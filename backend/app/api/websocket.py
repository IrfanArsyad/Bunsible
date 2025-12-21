import json
import asyncio
from typing import Dict, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.orm import Session
from app.database import get_db, SessionLocal
from app.models.job import Job, JobLog, JobStatus

router = APIRouter()


class ConnectionManager:
    """Manager for WebSocket connections"""

    def __init__(self):
        # Map of job_id to set of connected websockets
        self.active_connections: Dict[int, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, job_id: int):
        await websocket.accept()
        if job_id not in self.active_connections:
            self.active_connections[job_id] = set()
        self.active_connections[job_id].add(websocket)

    def disconnect(self, websocket: WebSocket, job_id: int):
        if job_id in self.active_connections:
            self.active_connections[job_id].discard(websocket)
            if not self.active_connections[job_id]:
                del self.active_connections[job_id]

    async def send_to_job(self, job_id: int, message: dict):
        if job_id in self.active_connections:
            dead_connections = set()
            for websocket in self.active_connections[job_id]:
                try:
                    await websocket.send_json(message)
                except Exception:
                    dead_connections.add(websocket)

            # Clean up dead connections
            for ws in dead_connections:
                self.active_connections[job_id].discard(ws)

    async def broadcast(self, message: dict):
        for job_id in list(self.active_connections.keys()):
            await self.send_to_job(job_id, message)


manager = ConnectionManager()


@router.websocket("/jobs/{job_id}")
async def job_websocket(
    websocket: WebSocket,
    job_id: int,
):
    """WebSocket endpoint for real-time job output"""
    await manager.connect(websocket, job_id)

    db = SessionLocal()
    try:
        # Get job
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            await websocket.send_json({"error": "Job not found"})
            await websocket.close()
            return

        # Send initial job state
        await websocket.send_json({
            "type": "job_status",
            "status": job.status.value,
            "started_at": job.started_at.isoformat() if job.started_at else None,
        })

        # Send existing logs
        logs = (
            db.query(JobLog)
            .filter(JobLog.job_id == job_id)
            .order_by(JobLog.id.asc())
            .all()
        )
        for log in logs:
            await websocket.send_json({
                "type": "log",
                "event_type": log.event_type,
                "host": log.host,
                "task": log.task,
                "output": log.output,
                "timestamp": log.timestamp.isoformat() if log.timestamp else None,
            })

        # If job is still running, poll for new logs
        last_log_id = logs[-1].id if logs else 0

        while True:
            try:
                # Check for client messages (like ping or close)
                try:
                    data = await asyncio.wait_for(
                        websocket.receive_text(),
                        timeout=1.0
                    )
                    if data == "ping":
                        await websocket.send_json({"type": "pong"})
                except asyncio.TimeoutError:
                    pass

                # Refresh job status
                db.refresh(job)

                # Check for new logs
                new_logs = (
                    db.query(JobLog)
                    .filter(JobLog.job_id == job_id, JobLog.id > last_log_id)
                    .order_by(JobLog.id.asc())
                    .all()
                )

                for log in new_logs:
                    await websocket.send_json({
                        "type": "log",
                        "event_type": log.event_type,
                        "host": log.host,
                        "task": log.task,
                        "output": log.output,
                        "timestamp": log.timestamp.isoformat() if log.timestamp else None,
                    })
                    last_log_id = log.id

                # Send status update
                await websocket.send_json({
                    "type": "job_status",
                    "status": job.status.value,
                })

                # If job is complete, send final message and close
                if job.status in [JobStatus.SUCCESSFUL, JobStatus.FAILED, JobStatus.CANCELED]:
                    await websocket.send_json({
                        "type": "job_complete",
                        "status": job.status.value,
                        "finished_at": job.finished_at.isoformat() if job.finished_at else None,
                    })
                    break

                await asyncio.sleep(0.5)

            except WebSocketDisconnect:
                break

    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        manager.disconnect(websocket, job_id)
        db.close()


@router.websocket("/all-jobs")
async def all_jobs_websocket(websocket: WebSocket):
    """WebSocket endpoint for monitoring all running jobs"""
    await websocket.accept()

    db = SessionLocal()
    try:
        while True:
            try:
                # Check for client messages
                try:
                    data = await asyncio.wait_for(
                        websocket.receive_text(),
                        timeout=2.0
                    )
                    if data == "ping":
                        await websocket.send_json({"type": "pong"})
                except asyncio.TimeoutError:
                    pass

                # Get running jobs
                running_jobs = (
                    db.query(Job)
                    .filter(Job.status.in_([JobStatus.PENDING, JobStatus.RUNNING]))
                    .all()
                )

                jobs_data = []
                for job in running_jobs:
                    jobs_data.append({
                        "id": job.id,
                        "name": job.name,
                        "status": job.status.value,
                        "started_at": job.started_at.isoformat() if job.started_at else None,
                    })

                await websocket.send_json({
                    "type": "running_jobs",
                    "jobs": jobs_data,
                })

                await asyncio.sleep(2.0)

            except WebSocketDisconnect:
                break

    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        db.close()


def get_connection_manager() -> ConnectionManager:
    """Get the connection manager instance"""
    return manager
