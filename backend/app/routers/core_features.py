"""
Core application API routes for Member 2.

Authentication is a future integration point. When Member 1 provides
app.dependencies.get_current_user and get_current_admin, this router will resolve
them automatically. Until then, the fallback dependencies return None and endpoints
remain unprotected. Public menu reads and order creation are safe for independent
testing; admin mutations should be connected to get_current_admin by Member 1.
"""

from importlib import import_module
from typing import Any, Optional
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

try:
    from app.schemas.core_schemas import (
        DeleteResponse,
        MenuItemCreate,
        MenuItemPage,
        MenuItemRead,
        MenuItemUpdate,
        OrderCreate,
        OrderPage,
        OrderRead,
        OrderUpdate,
    )
except (ImportError, ModuleNotFoundError):
    # app/schemas.py is a shared placeholder in this project and currently shadows
    # the app/schemas/ package directory. Load this module by its explicit path
    # until Member 1/3 provide the final shared package structure.
    schema_path = Path(__file__).resolve().parents[1] / "schemas" / "core_schemas.py"
    schema_spec = spec_from_file_location("member2_core_schemas", str(schema_path))
    if schema_spec is None or schema_spec.loader is None:
        raise ImportError("Unable to load app/schemas/core_schemas.py")
    core_schemas = module_from_spec(schema_spec)
    schema_spec.loader.exec_module(core_schemas)
    DeleteResponse = core_schemas.DeleteResponse
    MenuItemCreate = core_schemas.MenuItemCreate
    MenuItemPage = core_schemas.MenuItemPage
    MenuItemRead = core_schemas.MenuItemRead
    MenuItemUpdate = core_schemas.MenuItemUpdate
    OrderCreate = core_schemas.OrderCreate
    OrderPage = core_schemas.OrderPage
    OrderRead = core_schemas.OrderRead
    OrderUpdate = core_schemas.OrderUpdate
from app.services.core_service import CoreError, CoreService


router = APIRouter(prefix="/core", tags=["Core Features"])


def fallback_current_user() -> None:
    return None


def fallback_current_admin() -> None:
    return None


def resolve_dependency(name: str, fallback):
    try:
        dependencies = import_module("app.dependencies")
        return getattr(dependencies, name, fallback)
    except (ImportError, AttributeError):
        return fallback


get_current_user = resolve_dependency("get_current_user", fallback_current_user)
get_current_admin = resolve_dependency("get_current_admin", fallback_current_admin)


try:
    database_module = import_module("app.database")
    get_db = getattr(database_module, "get_db")
except (ImportError, AttributeError):
    def get_db():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Shared database dependency app.database.get_db is not configured",
        )


def load_shared_models():
    try:
        models = import_module("app.models")
    except ImportError:
        return None, None, None
    return (
        getattr(models, "MenuItem", None),
        getattr(models, "Order", None),
        getattr(models, "OrderItem", None),
    )


def get_core_service(db: Session = Depends(get_db)) -> CoreService:
    menu_model, order_model, order_item_model = load_shared_models()
    return CoreService(db, menu_model, order_model, order_item_model)


def execute(operation, *args, **kwargs):
    try:
        return operation(*args, **kwargs)
    except CoreError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail)


@router.get("/menu-items", response_model=MenuItemPage)
def list_menu_items(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: Optional[str] = Query(default=None, max_length=30),
    search: Optional[str] = Query(default=None, max_length=100),
    available: Optional[bool] = None,
    service: CoreService = Depends(get_core_service),
):
    return execute(
        service.menu_page,
        page=page,
        page_size=page_size,
        category=category,
        search=search,
        available=available,
    )


@router.get("/menu-items/{item_id}", response_model=MenuItemRead)
def get_menu_item(
    item_id: str,
    service: CoreService = Depends(get_core_service),
):
    return execute(service.get_menu_item, item_id)


# Administrator only when Member 1 connects get_current_admin.
@router.post(
    "/menu-items",
    response_model=MenuItemRead,
    status_code=status.HTTP_201_CREATED,
)
def create_menu_item(
    payload: MenuItemCreate,
    service: CoreService = Depends(get_core_service),
    admin: Any = Depends(get_current_admin),
):
    return execute(service.create_menu_item, payload)


# Administrator only when Member 1 connects get_current_admin.
@router.patch("/menu-items/{item_id}", response_model=MenuItemRead)
def update_menu_item(
    item_id: str,
    payload: MenuItemUpdate,
    service: CoreService = Depends(get_core_service),
    admin: Any = Depends(get_current_admin),
):
    return execute(service.update_menu_item, item_id, payload)


# Administrator only when Member 1 connects get_current_admin.
@router.delete("/menu-items/{item_id}", response_model=DeleteResponse)
def delete_menu_item(
    item_id: str,
    service: CoreService = Depends(get_core_service),
    admin: Any = Depends(get_current_admin),
):
    return execute(service.delete_menu_item, item_id)


# Authenticated user required by the future Member 1 dependency.
@router.post("/orders", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    service: CoreService = Depends(get_core_service),
    current_user: Any = Depends(get_current_user),
):
    user_id = getattr(current_user, "id", None) if current_user is not None else None
    return execute(service.create_order, payload, user_id)


@router.get("/orders", response_model=OrderPage)
def list_orders(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None, max_length=100),
    service: CoreService = Depends(get_core_service),
    current_user: Any = Depends(get_current_user),
):
    # Member 1 should supply an object with id and is_admin.
    is_admin = bool(getattr(current_user, "is_admin", False))
    user_id = getattr(current_user, "id", None) if current_user is not None else None
    if not is_admin:
        user_id = user_id
    else:
        user_id = None
    return execute(
        service.order_page,
        page=page,
        page_size=page_size,
        user_id=user_id,
        status=status_filter,
        search=search,
    )


@router.get("/orders/{order_id}", response_model=OrderRead)
def get_order(
    order_id: str,
    service: CoreService = Depends(get_core_service),
    current_user: Any = Depends(get_current_user),
):
    is_admin = bool(getattr(current_user, "is_admin", False))
    user_id = getattr(current_user, "id", None) if current_user is not None else None
    return execute(
        service.get_order,
        order_id,
        user_id=user_id,
        is_admin=is_admin,
    )


# Administrator only when Member 1 connects get_current_admin.
@router.patch("/orders/{order_id}", response_model=OrderRead)
def update_order(
    order_id: str,
    payload: OrderUpdate,
    service: CoreService = Depends(get_core_service),
    admin: Any = Depends(get_current_admin),
):
    return execute(service.update_order, order_id, payload)


# Administrator only when Member 1 connects get_current_admin.
@router.delete("/orders/{order_id}", response_model=DeleteResponse)
def delete_order(
    order_id: str,
    service: CoreService = Depends(get_core_service),
    admin: Any = Depends(get_current_admin),
):
    return execute(service.delete_order, order_id)