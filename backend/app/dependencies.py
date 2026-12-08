"""Shared FastAPI dependency exports for application modules."""

from app.database import get_db

__all__ = ["get_db"]