"""Publish report jobs to Vercel and run them in the private queue subscriber."""
from vercel.queue import DuplicateIdempotencyKeyError, RetryAfter, subscribe
from vercel.queue.sync import QueueClient

TOPIC = "workbench-report-jobs"


def publish(job_id: str) -> None:
    try:
        QueueClient(region="iad1").send(TOPIC, {"job_id": job_id}, idempotency_key=job_id)
    except DuplicateIdempotencyKeyError:
        pass


@subscribe(topic=TOPIC, consumer_group="report-worker", max_concurrency=1, retry_after=15)
def process_job(payload: dict[str, str]) -> None:
    from sqlalchemy import text

    from app import db, worker

    job_id = payload["job_id"]
    with db.engine.begin() as lease:
        available = lease.scalar(text("SELECT pg_try_advisory_xact_lock(hashtextextended(:job_id, 0))"), {"job_id": job_id})
        if not available:
            raise RetryAfter(15)
        worker.run(job_id)
