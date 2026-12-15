#!/usr/bin/env python3
"""Run Development Data Workbench on your own computer with one Python file: no Docker, no PowerShell or shell script.

    python run.py            the same as "up"
    python run.py up         install what is missing, start the API, the worker and the front end, and print the links
    python run.py status     what is running
    python run.py logs [api|worker|web] [--follow]
    python run.py up --follow    start the stack and follow all three logs
    python run.py down       stop everything

What it does, in order:
  1. checks Python 3.13 and Node.js 20.9 or later (it says what to install when one is missing);
  2. uses the bundled frontend/ folder or ATLAS_WEB_DIR. If both are absent, it can fetch from ATLAS_WEB_REPO;
  3. makes backend/.venv, installs the API packages, and runs "npm ci" in the frontend when needed;
  4. writes backend/.env.local from the example when there is none, with the local queue (jobs wait in the database, no Service Bus) and
     exports in the folder exports/;
  5. starts the API, the worker and the front end as background programs, waits until they answer and prints where to open.

Needs nothing else: SQLite for the data, the database itself as the job queue (QUEUE_CONNECTION=local) and a folder for exported files.
Settings: ATLAS_API_PORT (default 8000), ATLAS_WEB_PORT (3000), ATLAS_WEB_DIR, ATLAS_WEB_REPO and ATLAS_WEB_BRANCH (dev).
A busy port is skipped for the next free one.

Data leaves this computer in two cases, both off or public-only by default: Data360 (DATA360_URL, the public World Bank MCP endpoint; only
codes, years and the search text a person types are sent) and the AI model (MODEL_URL, empty: no model is called and a template writes).
A model address must be one you may send report content to (the company gateway or a model on this computer), never a public service.
Only the Python standard library is used here.

On a locked-down computer (only Python and Node.js, no Docker, no git):
  - Python 3.13 is needed. ATLAS_PYTHON=<path to python.exe or python3> picks one when several are installed. ATLAS_ALLOW_OLDER_PYTHON=1
    accepts 3.11 or 3.12 (NOT tested: the project declares 3.13).
  - If frontend/ is missing, set ATLAS_WEB_REPO to an approved repository URL. The launcher can use a GitHub ZIP without git.
  - Behind a company proxy set HTTPS_PROXY (pip, npm and git use it). For a company certificate set SSL_CERT_FILE (Python, pip) and
    NODE_EXTRA_CA_CERTS (Node, npm). run.py's own checks of this computer never go through the proxy.
  - The summary says whether Data360 can be reached from this computer; when it cannot, only the saved replies in data360-replies/ answer.
"""
from collections import deque
from contextlib import ExitStack, contextmanager
import json
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
STATE = ROOT / ".run"
RUN, LOGS = STATE / "pids", STATE / "logs"
ENV_FILE = BACKEND / ".env.local"
SERVICES = ("api", "worker", "web")
WINDOWS = os.name == "nt"
WEB_REPO = os.environ.get("ATLAS_WEB_REPO", "").strip()
WEB_BRANCH = os.environ.get("ATLAS_WEB_BRANCH", "dev")
DATA360 = "https://maimcpext.worldbank.org/ext/data360/mcp"
API_PORT = int(os.environ.get("ATLAS_API_PORT", "8000"))
WEB_PORT = int(os.environ.get("ATLAS_WEB_PORT", "3000"))
WEB_DIR = Path(os.environ.get("ATLAS_WEB_DIR", FRONTEND if FRONTEND.is_dir()
                              else STATE / "Report-FE" / "frontend")).expanduser().resolve()


def stop(msg):
    print(msg)
    sys.exit(1)


def say(msg):
    print(msg, flush=True)


def run(cmd, cwd=None, env=None, quiet=False):
    """Run a program and show its output; the exit code is what counts."""
    kw = {"stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL} if quiet else {}
    return subprocess.run([str(c) for c in cmd], cwd=cwd, env=env, **kw).returncode


# ---- what is needed ---------------------------------------------------------------------------------------------------------------

def python313():
    """The Python to make the virtual environment with: ATLAS_PYTHON, this one, or another on the PATH (py -3.13 on Windows)."""
    floor = (3, 11) if os.environ.get("ATLAS_ALLOW_OLDER_PYTHON") else (3, 13)
    asked = os.environ.get("ATLAS_PYTHON")
    candidates = [[asked]] if asked else [[sys.executable], ["py", "-3.13"], ["python3.13"], ["python3"], ["python"]]
    seen = []
    for cmd in candidates:
        exe = cmd[0] if os.path.isabs(cmd[0]) else shutil.which(cmd[0])
        if not exe:
            continue
        probe = subprocess.run([exe, *cmd[1:], "-c", "import sys;print('%d.%d' % sys.version_info[:2])"], capture_output=True, text=True)
        if probe.returncode != 0:
            continue
        found = tuple(int(x) for x in probe.stdout.strip().split("."))
        if found >= floor:
            if found < (3, 13):
                say(f"WARNING: Python {probe.stdout.strip()} is older than the 3.13 this project declares; it has not been tested here.")
            return [exe, *cmd[1:]]
        seen.append(f"{exe} is {probe.stdout.strip()}")
    stop(f"Python {'3.11' if floor == (3, 11) else '3.13'} or later is needed (https://www.python.org/downloads/)."
         + (f" Found: {'; '.join(seen)}." if seen else "")
         + " Install it, or set ATLAS_PYTHON to its path, then run this file again.")


def venv_python():
    for p in (BACKEND / ".venv" / "Scripts" / "python.exe", BACKEND / ".venv" / "bin" / "python"):
        if p.exists():
            return str(p)
    return None


def check_node():
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        stop("Node.js 20.9 or later is needed (https://nodejs.org, the LTS version). Install it, then run this file again.")
    out = subprocess.run([node, "-v"], capture_output=True, text=True).stdout.strip().lstrip("v")
    try:
        major, minor = (int(x) for x in out.split(".")[:2])
    except ValueError:
        stop(f"Could not read the Node.js version ({out!r}).")
    if (major, minor) < (20, 9):
        stop(f"Node.js is too old (v{out}); 20.9 or later is needed.")
    return node, npm


def download_web(vpy, repo):
    """The front end as a zip from GitHub, for a computer without git. Done with the virtual environment's Python (it has certifi)."""
    address = urllib.parse.urlsplit(WEB_REPO)
    if address.scheme != "https" or address.hostname != "github.com" or address.username or address.password:
        stop("ZIP download requires an HTTPS GitHub repository URL. Set ATLAS_WEB_DIR to a local frontend folder instead.")
    say(f"Downloading the front end (branch {WEB_BRANCH}) as a ZIP ...")
    code = (
        "import io,sys,shutil,urllib.request,zipfile,pathlib\n"
        "url,dest=sys.argv[1],pathlib.Path(sys.argv[2])\n"
        "data=urllib.request.urlopen(url,timeout=180).read()\n"
        "tmp=dest.parent/(dest.name+'.download'); shutil.rmtree(tmp,ignore_errors=True)\n"
        "zipfile.ZipFile(io.BytesIO(data)).extractall(tmp)\n"
        "inner=next(p for p in tmp.iterdir() if p.is_dir()); inner.rename(dest); shutil.rmtree(tmp,ignore_errors=True)\n")
    env = dict(os.environ)
    ca = subprocess.run([vpy, "-c", "import certifi;print(certifi.where())"], capture_output=True, text=True)
    if "SSL_CERT_FILE" not in env and ca.returncode == 0 and ca.stdout.strip():
        env["SSL_CERT_FILE"] = ca.stdout.strip()
    base = WEB_REPO.rstrip("/").removesuffix(".git")
    branch = urllib.parse.quote(WEB_BRANCH, safe="/")
    if run([vpy, "-c", code, f"{base}/archive/refs/heads/{branch}.zip", repo], env=env) != 0:
        stop(f"The download failed. Download the configured repository as a ZIP, unzip it as {repo}, and run this again. "
             "Behind a company proxy set HTTPS_PROXY (and SSL_CERT_FILE for a company certificate).")


def find_web(vpy):
    """Find the local front end, or fetch it from the configured repository."""
    if (WEB_DIR / "package.json").exists():
        return WEB_DIR
    repo = WEB_DIR.parent
    if "ATLAS_WEB_DIR" in os.environ:
        stop(f"ATLAS_WEB_DIR is {WEB_DIR} but there is no package.json in it.")
    if repo.exists():
        stop(f"{repo} exists but has no frontend/package.json. Remove it or set ATLAS_WEB_DIR to the front end's folder.")
    if not WEB_REPO:
        stop("The front end is missing. Set ATLAS_WEB_DIR to a local frontend folder or set ATLAS_WEB_REPO to its repository URL.")
    repo.parent.mkdir(parents=True, exist_ok=True)
    if shutil.which("git"):
        say(f"The front end is missing. Cloning branch {WEB_BRANCH} into {repo} ...")
        if run(["git", "clone", "--branch", WEB_BRANCH, "--", WEB_REPO, repo]) != 0:
            stop("git clone failed. Clone the front end yourself, or set ATLAS_WEB_DIR. Behind a company proxy set HTTPS_PROXY.")
    else:
        download_web(vpy, repo)
    if not (WEB_DIR / "package.json").exists():
        stop(f"The front end was fetched but {WEB_DIR / 'package.json'} is missing. Set ATLAS_WEB_DIR to the folder with package.json.")
    return WEB_DIR


# ---- the API's packages -----------------------------------------------------------------------------------------------------------

def dependencies(vpy):
    """The packages of [project] dependencies in pyproject.toml (the dev group is left out)."""
    code = ("import tomllib,json,sys;d=tomllib.load(open(sys.argv[1],'rb'));print(json.dumps(d['project']['dependencies']))")
    out = subprocess.run([vpy, "-c", code, str(BACKEND / "pyproject.toml")], capture_output=True, text=True)
    if out.returncode != 0:
        stop("Could not read the dependencies from pyproject.toml.")
    return json.loads(out.stdout)


def setup_python(py):
    if not venv_python():
        say("Creating backend/.venv ...")
        if run([*py, "-m", "venv", BACKEND / ".venv"]) != 0:
            stop("Could not create the virtual environment.")
    vpy = venv_python()
    marker = STATE / "python-installed.json"
    wanted = {"python": subprocess.run([vpy, "-c", "import sys;print(sys.version)"], capture_output=True, text=True).stdout.strip(),
              "deps": dependencies(vpy)}
    if marker.exists() and json.loads(marker.read_text()) == wanted:
        return vpy
    say("Installing the API packages ...")
    if run([vpy, "-m", "pip", "--version"], quiet=True) and run([vpy, "-m", "ensurepip"]):
        stop("Could not install pip in backend/.venv.")
    STATE.mkdir(exist_ok=True)
    if run([vpy, "-m", "pip", "install", "--disable-pip-version-check", "-q", *wanted["deps"]]) != 0:
        stop("pip install failed. Behind a company proxy set HTTPS_PROXY; for a company certificate set SSL_CERT_FILE (or PIP_CERT); for a private package index set PIP_INDEX_URL.")
    marker.write_text(json.dumps(wanted))
    return vpy


# ---- the front end's packages -----------------------------------------------------------------------------------------------------

def setup_web(web, npm):
    lock = web / "package-lock.json"
    marker = STATE / "web-installed.txt"
    stamp = f"{lock.stat().st_mtime_ns if lock.exists() else 0}"
    if (web / "node_modules/next/dist/bin/next").is_file() and marker.exists() and marker.read_text() == stamp:
        return
    say("Installing the front end's packages with npm (several minutes the first time) ...")
    ok = run([npm, "ci", "--no-audit", "--no-fund"], cwd=web) == 0 if lock.exists() else False
    if not ok and run([npm, "install", "--no-audit", "--no-fund"], cwd=web) != 0:
        stop("npm install failed in the front end. Behind a company proxy set HTTPS_PROXY; for a company certificate set NODE_EXTRA_CA_CERTS; for a private registry set npm_config_registry.")
    STATE.mkdir(exist_ok=True)
    marker.write_text(stamp)


# ---- the settings file ------------------------------------------------------------------------------------------------------------

def read_env():
    values = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            m = re.match(r"^([A-Za-z_][A-Za-z0-9_]*)=(.*)$", line)
            if m and not line.lstrip().startswith("#"):
                values[m.group(1)] = m.group(2).strip()
    return values


def init_env():
    """.env.local from the example, for a run with no container: the database is the queue and exports go to a folder."""
    if ENV_FILE.exists():
        return False
    text = (BACKEND / ".env.example").read_text(encoding="utf-8")
    for key, value in (("QUEUE_CONNECTION", "local"), ("FILES_CONNECTION", "folder:exports"), ("DATA360_URL", DATA360)):
        text = re.sub(rf"(?m)^{key}=.*$", lambda _m: f"{key}={value}", text)
    ENV_FILE.write_text(text, encoding="utf-8", newline="\n")
    return True


# ---- ports and the programs' environment ------------------------------------------------------------------------------------------

def busy(port):
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def free_port(preferred, taken=()):
    for port in range(preferred, preferred + 30):
        if port not in taken and not busy(port):
            return port
    stop(f"No free port from {preferred} to {preferred + 29}. Set ATLAS_API_PORT and ATLAS_WEB_PORT.")


def ports_file():
    return STATE / "ports.json"


def saved_ports():
    try:
        return json.loads(ports_file().read_text())
    except (OSError, ValueError):
        return None


def api_env(vpy, web_port):
    env = dict(os.environ)
    local = read_env()
    env.setdefault("QUEUE_CONNECTION", local.get("QUEUE_CONNECTION", "local"))
    env.setdefault("FILES_CONNECTION", local.get("FILES_CONNECTION", "folder:exports"))
    # An environment variable wins over .env.local, so the front end's address is always the one in use.
    env["CORS_ORIGINS"] = json.dumps([f"http://localhost:{web_port}", f"http://127.0.0.1:{web_port}"])
    env.update(APP_ENV="local", AUTH_MODE="dev", ATLAS_LOCAL_STACK="1")
    env["PYTHONUNBUFFERED"] = "1"      # the log files show lines as they happen
    # A Python from python.org on macOS has no certificate bundle of its own: point it at certifi's (it is installed with the Azure packages).
    if "SSL_CERT_FILE" not in env:
        ca = subprocess.run([vpy, "-c", "import certifi;print(certifi.where())"], capture_output=True, text=True)
        if ca.returncode == 0 and ca.stdout.strip():
            env["SSL_CERT_FILE"] = ca.stdout.strip()
    return env


def web_env(api_port, web_port):
    env = dict(os.environ)
    env.update(NEXT_PUBLIC_API_BASE_URL=f"http://127.0.0.1:{api_port}/api/v1", NEXT_PUBLIC_API_LIVE="all",
               NEXT_PUBLIC_AUTH_BYPASS="true", NEXT_TELEMETRY_DISABLED="1", ATLAS_LOCAL_STACK="1", PORT=str(web_port))
    return env


# ---- processes --------------------------------------------------------------------------------------------------------------------

def pid_of(name):
    f = RUN / f"{name}.pid"
    if not f.exists():
        return None
    try:
        pid = int(f.read_text().strip())
    except ValueError:
        return None
    if pid <= 1:
        return None
    if WINDOWS:
        out = subprocess.run(["tasklist", "/FI", f"PID eq {pid}", "/NH"], capture_output=True, text=True).stdout
        return pid if str(pid) in out else None
    try:
        return pid if os.getpgid(pid) == pid else None
    except OSError:
        return None


def start(name, cmd, cwd, env):
    """Start a program detached from this window; its pid goes to .run/pids, its output to .run/logs."""
    existing = pid_of(name)
    if existing:
        say(f"  {name} already running (pid {existing})")
        return
    RUN.mkdir(parents=True, exist_ok=True)
    LOGS.mkdir(parents=True, exist_ok=True)
    kw = {}
    if WINDOWS:
        kw["creationflags"] = 0x08000000 | 0x00000200   # CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP
    else:
        kw["start_new_session"] = True
    with (LOGS / f"{name}.log").open("ab") as out:
        p = subprocess.Popen([str(c) for c in cmd], cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                             stdout=out, stderr=subprocess.STDOUT, **kw)
    (RUN / f"{name}.pid").write_text(str(p.pid))
    say(f"  started {name} (pid {p.pid}, log .run/logs/{name}.log)")
    return p


def stop_named(name):
    pid = pid_of(name)
    if pid:
        if WINDOWS:
            subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True)
        else:
            try:
                os.killpg(pid, signal.SIGTERM)
            except OSError:
                pass
        say(f"  stopped {name}")
    (RUN / f"{name}.pid").unlink(missing_ok=True)


# Checks of this computer's own servers never go through a company proxy (HTTP_PROXY would send 127.0.0.1 to it).
LOCAL = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def answers(url, timeout=3, origin=None):
    request = urllib.request.Request(url, headers={"Origin": origin} if origin else {})
    try:
        with LOCAL.open(request, timeout=timeout) as reply:
            return 200 <= reply.status < 300 and (
                origin is None or reply.headers.get("Access-Control-Allow-Origin") == origin
            )
    except (OSError, ValueError):
        return False


def wait_for(url, what, seconds, name, process=None, origin=None):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if (process is not None and process.poll() is not None) or not pid_of(name):
            stop(f"{what} stopped while starting. See .run/logs/{name}.log")
        if answers(url, origin=origin):
            return True
        time.sleep(0.5)
    return False


# ---- commands ---------------------------------------------------------------------------------------------------------------------

def cmd_up():
    py = python313()
    node, npm = check_node()
    vpy = setup_python(py)
    web = find_web(vpy)
    setup_web(web, npm)
    made = init_env()
    running = {name for name in SERVICES if pid_of(name)}
    saved = saved_ports() if running else None
    if saved:
        api_port, web_port = saved["api"], saved["web"]
    else:
        api_port = free_port(API_PORT)
        web_port = free_port(WEB_PORT, taken=(api_port,))
        STATE.mkdir(exist_ok=True)
        ports_file().write_text(json.dumps({"api": api_port, "web": web_port}))
    if (api_port, web_port) != (API_PORT, WEB_PORT) and not saved:
        say(f"Ports: the API uses {api_port} and the front end {web_port} (the usual ones are busy).")
    say("Starting:")
    env = api_env(vpy, web_port)
    origin = f"http://127.0.0.1:{web_port}"
    try:
        api = start("api", [vpy, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
                            "--port", api_port, "--no-access-log"], BACKEND, env)
        say("Waiting for the API ...")
        if not wait_for(f"http://127.0.0.1:{api_port}/api/v1/me", "The API", 90, "api", api, origin):
            stop("The API did not answer the frontend in 90 seconds. See .run/logs/api.log")

        worker = start("worker", [vpy, "-m", "app.worker"], BACKEND, env)
        next_bin = web / "node_modules" / "next" / "dist" / "bin" / "next"
        frontend = start("web", [node, next_bin, "dev", "--hostname", "127.0.0.1", "--port", web_port],
                         web, web_env(api_port, web_port))
        say("Waiting for the frontend ...")
        if not wait_for(f"{origin}/home", "The frontend", 240, "web", frontend):
            stop("The frontend did not answer in 4 minutes. See .run/logs/web.log")
        if (worker is not None and worker.poll() is not None) or not pid_of("worker"):
            stop("The worker stopped while starting. See .run/logs/worker.log")
    except (OSError, SystemExit, KeyboardInterrupt):
        for name in reversed(SERVICES):
            if name not in running:
                stop_named(name)
        if not running:
            ports_file().unlink(missing_ok=True)
        raise
    say("Checking Data360 ...")
    url = env.get("DATA360_URL", read_env().get("DATA360_URL", ""))
    summary(api_port, web_port, made, env, data360_check(vpy, url, env))


def data360_check(vpy, url, env):
    """Can this computer reach the Data360 endpoint? One MCP "initialize" message (it carries only the name of this client), with the same
    certificates the API uses. Returns a short sentence."""
    if not url:
        return "OFF: only the saved replies in data360-replies/ answer"
    code = ("import json,sys,urllib.request\n"
            "r=urllib.request.Request(sys.argv[1],json.dumps({'jsonrpc':'2.0','id':1,'method':'initialize','params':{'protocolVersion':'2025-06-18',"
            "'capabilities':{},'clientInfo':{'name':'atlas-run-check','version':'0.1'}}}).encode(),{'Content-Type':'application/json',"
            "'Accept':'application/json, text/event-stream','User-Agent':'mcp-client/0.1'})\n"
            "urllib.request.urlopen(r,timeout=15).read(200)\n")
    out = subprocess.run([vpy, "-c", code, url], capture_output=True, text=True, env=env)
    if out.returncode == 0:
        return f"live from {url} (reachable from this computer)"
    reason = (out.stderr.strip().splitlines() or ["no answer"])[-1][:110]
    return (f"NOT reachable from this computer ({reason}). Only the saved replies in data360-replies/ answer; "
            "behind a company proxy set HTTPS_PROXY, for a company certificate SSL_CERT_FILE")


def summary(api_port, web_port, made, env, data360_line):
    queue = env["QUEUE_CONNECTION"]
    model = env.get("MODEL_URL", read_env().get("MODEL_URL", ""))
    line = "=" * 74
    say("")
    say(line)
    say(" DEVELOPMENT DATA WORKBENCH IS RUNNING")
    say(f"   Open this:        http://127.0.0.1:{web_port}/home")
    say(f"   API:              http://127.0.0.1:{api_port}/api/v1      docs: http://127.0.0.1:{api_port}/api/v1/docs")
    say("")
    say(f"   Jobs:             {'wait in the database; the worker runs them' if queue == 'local' else 'queue ' + (queue.split(';')[0] if queue else 'not set')}")
    say(f"   Data360:          {data360_line}")
    say(f"   AI model:         {'on' if model else 'off: a template writes the text'}")
    say(f"   Settings file:    backend/.env.local{' (just made from .env.example)' if made else ''}")
    say(f"   Live logs:        python run.py logs --follow")
    say("   Stop it:          python run.py down")
    say(line)


def cmd_status():
    ports = saved_ports()
    for name in SERVICES:
        pid = pid_of(name)
        say(f"{name:7} {'running (pid ' + str(pid) + ')' if pid else 'not running'}")
    if ports:
        say(f"API  answers: {answers(f'http://127.0.0.1:{ports['api']}/api/v1/health')}   (http://localhost:{ports['api']}/api/v1)")
        say(f"Web  answers: {answers(f'http://127.0.0.1:{ports['web']}/')}   (http://localhost:{ports['web']})")


def cmd_logs(name, follow=False):
    names = (name,) if name else SERVICES
    if name and name not in SERVICES:
        stop("Choose one log: api, worker, or web.")
    files = [(service, LOGS / f"{service}.log") for service in names]
    files = [(service, file) for service, file in files if file.is_file()]
    if not files:
        stop("No log files exist yet. Start the stack with python run.py up.")

    with ExitStack() as opened:
        streams = [(service, opened.enter_context(file.open(encoding="utf-8", errors="replace")))
                   for service, file in files]
        for service, stream in streams:
            for line in deque(stream, maxlen=60):
                say(f"[{service}] {line.rstrip()}" if not name else line.rstrip())
        while follow:
            for service, stream in streams:
                for line in stream:
                    say(f"[{service}] {line.rstrip()}" if not name else line.rstrip())
            time.sleep(0.25)


def cmd_down():
    for name in reversed(SERVICES):
        stop_named(name)
    ports_file().unlink(missing_ok=True)
    say("Stopped. Your reports are kept in backend/atlas.db.")


@contextmanager
def lock_stack():
    with (ROOT / ".atlas-local.lock").open("ab") as lock:
        try:
            if WINDOWS:
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except (BlockingIOError, PermissionError):
            stop("Another launcher is active. If it runs in the foreground, press Ctrl+C in its terminal.")
        yield


def main(argv):
    follow = any(arg in ("-f", "--follow") for arg in argv)
    args = [arg for arg in argv if arg not in ("-f", "--follow")]
    command = args[0] if args else "up"
    if command == "up":
        with lock_stack():
            cmd_up()
        if follow:
            cmd_logs(None, follow=True)
    elif command == "status":
        cmd_status()
    elif command == "logs":
        cmd_logs(args[1] if len(args) > 1 else None if follow else "api", follow)
    elif command == "down":
        with lock_stack():
            cmd_down()
    else:
        stop("usage: python run.py [up] [--follow] | status | logs [api|worker|web] [--follow] | down")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except KeyboardInterrupt:
        pass
