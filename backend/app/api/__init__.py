from fastapi import APIRouter
from app.api import auth, inventory, playbooks, jobs, schedules, websocket, dashboard, audit_logs, notifications, variables, cloudflare

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
api_router.include_router(inventory.router, prefix="/inventories", tags=["Inventory"])
api_router.include_router(playbooks.router, prefix="/playbooks", tags=["Playbooks"])
api_router.include_router(jobs.router, prefix="/jobs", tags=["Jobs"])
api_router.include_router(schedules.router, prefix="/schedules", tags=["Schedules"])
api_router.include_router(audit_logs.router, prefix="/audit-logs", tags=["Audit Logs"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(variables.router, prefix="/variables", tags=["Variables"])
api_router.include_router(cloudflare.router, prefix="/cloudflare", tags=["Cloudflare Tunnels"])
api_router.include_router(websocket.router, prefix="/ws", tags=["WebSocket"])
