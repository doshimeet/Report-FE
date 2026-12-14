#!/usr/bin/env python3
"""Runs the Atlas Studio front end against an Atlas Studio API that someone else runs and shares through a tunnel.

    1. python3 run.py   The first time it makes a file .env here and stops.
    2. Open .env and put the token in it: ATLAS_API_TOKEN=<the token> (the person who runs the back end sends it to you).
       ATLAS_API_URL is already the address of the API; change it only if you are told to.
    3. python3 run.py   again. Open the link it prints. Ctrl+C stops it.

It needs Python 3.9 or later and Node.js 20.9 or later, and nothing else (standard library only). It installs the front end's
packages on the first run (npm ci), checks that the API and the token work, and starts the front end.

The browser never gets the token. The front end has a route of its own (frontend/src/pages/api/v1) that adds the token on the
server and forwards the call to the API; this script gives that route its two settings, API_UPSTREAM and API_TOKEN, and nothing
else puts the token anywhere (it is not in the page, and not in a file of the front end).
"""
import http.client
import json
import os
import re
import shutil
import signal
import socket
import ssl
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

# Where the API is, unless .env says otherwise. A stable address that forwards to the computer that runs the back end.
DEFAULT_API_URL = "https://atlas-studio-api.vercel.app"
ROOT = Path(__file__).resolve().parent
WEB = ROOT / "frontend"


def say(text=""):
    print(text, flush=True)


def stop(text):
    print(f"\n{text}\n", file=sys.stderr, flush=True)
    raise SystemExit(1)


def read_env() -> dict:
    """ATLAS_API_URL and ATLAS_API_TOKEN, from .env and then from the environment (the environment wins)."""
    values = {}
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                values[key.strip()] = value.strip().strip("'\"")
    for key in ("ATLAS_API_URL", "ATLAS_API_TOKEN", "ATLAS_WEB_PORT"):
        if os.environ.get(key):
            values[key] = os.environ[key]
    return values


def api_base(value: str) -> urllib.parse.SplitResult:
    """The API address as written: with or without /api/v1 at the end."""
    value = value.strip().rstrip("/")
    if not re.match(r"^https?://", value):
        stop(f"ATLAS_API_URL must start with https:// (it is: {value!r}).")
    if not value.endswith("/api/v1"):
        value += "/api/v1"
    return urllib.parse.urlsplit(value)


def free_port(wanted: int) -> int:
    for port in range(wanted, wanted + 40):
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", port)) != 0:
                return port
    stop(f"No free port from {wanted} to {wanted + 39}.")


def ssl_context() -> ssl.SSLContext:
    ctx = _ssl_context()
    # Python 3.13 added strict certificate checks; a company proxy's root certificate often lacks the
    # "Authority Key Identifier" field and fails them. The chain and the host name are still verified.
    if hasattr(ssl, "VERIFY_X509_STRICT"):
        ctx.verify_flags &= ~ssl.VERIFY_X509_STRICT
    return ctx


def _ssl_context() -> ssl.SSLContext:
    """The default one, unless this Python has no certificate bundle (a Python from python.org on a Mac has none): then the first
    bundle that is on the computer. A company certificate goes in SSL_CERT_FILE."""
    paths = ssl.get_default_verify_paths()
    if os.environ.get("SSL_CERT_FILE") or (paths.cafile and os.path.exists(paths.cafile)) or (paths.capath and os.path.isdir(paths.capath)):
        return ssl.create_default_context()
    candidates = ["/etc/ssl/cert.pem", "/etc/ssl/certs/ca-certificates.crt", "/etc/pki/tls/certs/ca-bundle.crt"]
    try:
        import certifi
        candidates.insert(0, certifi.where())
    except ImportError:
        pass
    for bundle in candidates:
        if os.path.exists(bundle):
            return ssl.create_default_context(cafile=bundle)
    return ssl.create_default_context()


def connect(base: urllib.parse.SplitResult, timeout=60):
    if base.scheme == "https":
        return http.client.HTTPSConnection(base.netloc, timeout=timeout, context=ssl_context())
    return http.client.HTTPConnection(base.netloc, timeout=timeout)


def check_api(base, token: str) -> None:
    """Asks the API who the token is. Says plainly what is wrong when it does not answer."""
    try:
        for path, headers in (("/health", {}), ("/me", {"Authorization": f"Bearer {token}"})):
            conn = connect(base, 20)
            conn.request("GET", base.path + path, headers=headers)
            reply = conn.getresponse()
            reply.read()
            conn.close()
            if reply.status == 401:
                stop("The API refused the token (401). Ask for the current ATLAS_API_TOKEN and put it in .env.")
            if reply.status != 200:
                stop(f"The API answered {reply.status} to {path}. Is ATLAS_API_URL right, and is the tunnel still up?")
    except (OSError, http.client.HTTPException) as error:
        stop(f"The API at {base.geturl()} does not answer ({error}). A quick tunnel gets a new address each time it starts: "
             "ask for the current ATLAS_API_URL.")


def node_ok() -> str:
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        stop("Node.js 20.9 or later is needed (it has npm). Install it from https://nodejs.org and run this again.")
    version = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
    major, minor = (int(part) for part in re.findall(r"\d+", version)[:2])
    if (major, minor) < (20, 9):
        stop(f"Node.js {version} is too old. Version 20.9 or later is needed.")
    return npm


def install(npm: str) -> None:
    lock = WEB / "package-lock.json"
    marker = WEB / "node_modules" / ".atlas-run-installed"
    stamp = f"{lock.stat().st_mtime_ns}:{lock.stat().st_size}"
    if (WEB / "node_modules").exists() and marker.exists() and marker.read_text() == stamp:
        return
    say("Installing the front end's packages (the first time takes a minute or two) ...")
    if subprocess.run([npm, "ci"], cwd=WEB).returncode != 0:
        stop("npm ci failed. Behind a company proxy set HTTPS_PROXY; for a company certificate set NODE_EXTRA_CA_CERTS.")
    marker.write_text(stamp)


def main() -> None:
    env = read_env()
    if not (ROOT / ".env").exists():
        example = ROOT / ".env.example"
        if example.exists():
            shutil.copy(example, ROOT / ".env")
    env.setdefault("ATLAS_API_URL", DEFAULT_API_URL)
    token = env.get("ATLAS_API_TOKEN", "").strip()
    if not token or token.startswith("<"):
        stop("Update the .env file with the token: open .env in this folder, set ATLAS_API_TOKEN=<the token the person who runs the "
             "back end sent you>, save it and run this again.\n"
             f"(The API address is {env['ATLAS_API_URL']}. It is set already.)")
    base = api_base(env["ATLAS_API_URL"])
    if not WEB.is_dir():
        stop(f"The front end folder {WEB} is not here. Run this from the Report-FE folder.")
    npm = node_ok()
    say(f"Checking the API at {base.scheme}://{base.netloc} ...")
    check_api(base, token)
    say("The API answers and accepts the token.")
    install(npm)
    web_port = free_port(int(env.get("ATLAS_WEB_PORT", 3000)))
    # API_UPSTREAM and API_TOKEN are read by the front end's own server route and never sent to the browser (no NEXT_PUBLIC_).
    # NEXT_PUBLIC_* are read when the dev server starts, and an environment variable wins over any .env.local of the front end.
    # DATA_MODE=live: every service calls the API, and no sample data is ever shown. The base address is left out, so the app calls
    # its own /api/v1.
    child_env = {**os.environ, "PORT": str(web_port), "API_UPSTREAM": base.geturl(), "API_TOKEN": token,
                 "NEXT_PUBLIC_DATA_MODE": "live", "NEXT_PUBLIC_AUTH_BYPASS": "true", "NEXT_TELEMETRY_DISABLED": "1"}
    child_env.pop("NEXT_PUBLIC_API_BASE_URL", None)
    child_env.pop("ATLAS_API_TOKEN", None)
    say("")
    say(f"  Front end:  http://localhost:{web_port}      (the sign-in button signs in a local user)")
    say(f"  The API:    {base.geturl()}   (the front end's server adds the token)")
    say("  Ctrl+C stops it.")
    say("")
    web = subprocess.Popen([npm, "run", "dev"], cwd=WEB, env=child_env)
    try:
        while web.poll() is None:
            time.sleep(0.5)
        stop(f"The front end stopped (exit code {web.returncode}).")
    except KeyboardInterrupt:
        say("\nStopping ...")
    finally:
        if web.poll() is None:
            web.terminate()
            try:
                web.wait(10)
            except subprocess.TimeoutExpired:
                web.kill()


if __name__ == "__main__":
    main()
