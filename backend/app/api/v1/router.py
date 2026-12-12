"""API v1 router registration."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    admin,
    audit,
    auth,
    doctors,
    health,
    institutions,
    notifications,
    patients,
    reports,
    sharing,
    users,
    verification,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(patients.router)
api_router.include_router(doctors.router)
api_router.include_router(institutions.router)
api_router.include_router(reports.router)
api_router.include_router(verification.router)
api_router.include_router(sharing.router)
api_router.include_router(notifications.router)
api_router.include_router(admin.router)
api_router.include_router(audit.router)
