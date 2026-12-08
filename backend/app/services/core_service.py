"""
Member 2 core business logic.

This module deliberately imports no database connection and no shared ORM models at
import time. The caller supplies the SQLAlchemy Session and shared model classes.
This makes the module independently usable and keeps integration with Member 1/3
configuration under their control.

Expected shared model interface:

app.models.MenuItem
    id, name, category, category_label, price, description, image, rating, eta,
    is_available

app.models.Order
    id, user_id, status, placed_at, eta_at, subtotal, delivery_fee, tax, total,
    customer_first_name, customer_last_name, customer_email, customer_phone,
    customer_address, customer_city, customer_state, customer_country,
    customer_zip_code, payment_method, payment_detail

app.models.OrderItem
    id, order_id, menu_item_id, name, price, quantity, image
"""

import math
import re
import uuid
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, Optional, Type

from sqlalchemy.exc import IntegrityError, SQLAlchemyError


class CoreError(Exception):
    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class CoreService:
    DELIVERY_FEE = Decimal("40.00")
    FREE_DELIVERY_ABOVE = Decimal("500.00")
    TAX_RATE = Decimal("0.05")

    def __init__(
        self,
        db: Any,
        menu_item_model: Optional[Type[Any]] = None,
        order_model: Optional[Type[Any]] = None,
        order_item_model: Optional[Type[Any]] = None,
    ):
        self.db = db
        self.MenuItem = menu_item_model
        self.Order = order_model
        self.OrderItem = order_item_model

    def require_models(self, *names: str) -> None:
        missing = [name for name in names if getattr(self, name) is None]
        if missing:
            raise CoreError(
                503,
                "Core module is not connected to the shared models: " + ", ".join(missing),
            )

    @staticmethod
    def slugify(value: str) -> str:
        value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
        return value[:90] or "item-" + uuid.uuid4().hex[:8]

    @staticmethod
    def money(value: Decimal) -> Decimal:
        return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    @staticmethod
    def as_dict(item: Any) -> Dict[str, Any]:
        fields = (
            "id", "name", "category", "category_label", "price", "description",
            "image", "rating", "eta", "is_available",
        )
        return {field: getattr(item, field) for field in fields if hasattr(item, field)}

    def menu_page(
        self,
        page: int,
        page_size: int,
        category: Optional[str] = None,
        search: Optional[str] = None,
        available: Optional[bool] = None,
    ):
        self.require_models("MenuItem")
        try:
            query = self.db.query(self.MenuItem)
            if category:
                query = query.filter(self.MenuItem.category == category.strip().lower())
            if available is not None:
                query = query.filter(self.MenuItem.is_available.is_(available))
            if search:
                pattern = "%" + search.strip().lower() + "%"
                query = query.filter(
                    self.MenuItem.name.ilike(pattern)
                    | self.MenuItem.description.ilike(pattern)
                )
            total = query.count()
            rows = (
                query.order_by(self.MenuItem.name.asc())
                .offset((page - 1) * page_size)
                .limit(page_size)
                .all()
            )
            pages = max(1, math.ceil(total / page_size)) if total else 0
            return {
                "items": [self.as_dict(row) for row in rows],
                "total": total,
                "page": page,
                "page_size": page_size,
                "pages": pages,
            }
        except SQLAlchemyError as exc:
            raise CoreError(500, "Unable to retrieve menu items") from exc

    def get_menu_item(self, item_id: str):
        self.require_models("MenuItem")
        item = self.db.query(self.MenuItem).filter(self.MenuItem.id == item_id).first()
        if not item:
            raise CoreError(404, "Menu item not found")
        return self.as_dict(item)

    def create_menu_item(self, payload: Any):
        self.require_models("MenuItem")
        data = payload.dict() if hasattr(payload, "dict") else dict(payload)
        item_id = data.pop("id", None) or self.slugify(data["name"])

        if self.db.query(self.MenuItem).filter(self.MenuItem.id == item_id).first():
            raise CoreError(409, "A menu item with this id already exists")
        duplicate = (
            self.db.query(self.MenuItem)
            .filter(
                self.MenuItem.name.ilike(data["name"].strip()),
                self.MenuItem.category == data["category"],
            )
            .first()
        )
        if duplicate:
            raise CoreError(409, "A menu item with this name already exists in the category")

        try:
            item = self.MenuItem(id=item_id, **data)
            self.db.add(item)
            self.db.commit()
            self.db.refresh(item)
            return self.as_dict(item)
        except IntegrityError as exc:
            self.db.rollback()
            raise CoreError(409, "Menu item conflicts with existing data") from exc
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to create menu item") from exc

    def update_menu_item(self, item_id: str, payload: Any):
        self.require_models("MenuItem")
        item = self.db.query(self.MenuItem).filter(self.MenuItem.id == item_id).first()
        if not item:
            raise CoreError(404, "Menu item not found")

        data = payload.dict(exclude_unset=True) if hasattr(payload, "dict") else dict(payload)
        final_name = data.get("name", item.name)
        final_category = data.get("category", item.category)
        duplicate = (
            self.db.query(self.MenuItem)
            .filter(
                self.MenuItem.id != item_id,
                self.MenuItem.name.ilike(final_name.strip()),
                self.MenuItem.category == final_category,
            )
            .first()
        )
        if duplicate:
            raise CoreError(409, "A menu item with this name already exists in the category")

        try:
            for field, value in data.items():
                setattr(item, field, value)
            self.db.commit()
            self.db.refresh(item)
            return self.as_dict(item)
        except IntegrityError as exc:
            self.db.rollback()
            raise CoreError(409, "Menu item conflicts with existing data") from exc
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to update menu item") from exc

    def delete_menu_item(self, item_id: str):
        self.require_models("MenuItem")
        item = self.db.query(self.MenuItem).filter(self.MenuItem.id == item_id).first()
        if not item:
            raise CoreError(404, "Menu item not found")
        try:
            self.db.delete(item)
            self.db.commit()
            return {"deleted": True, "id": item_id}
        except IntegrityError as exc:
            self.db.rollback()
            raise CoreError(
                409,
                "Menu item cannot be deleted because it is used by existing orders",
            ) from exc
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to delete menu item") from exc

    def order_item_dict(self, item: Any):
        return {
            "menu_item_id": getattr(item, "menu_item_id"),
            "name": getattr(item, "name"),
            "price": getattr(item, "price"),
            "quantity": getattr(item, "quantity"),
            "image": getattr(item, "image", None),
        }

    def order_dict(self, order: Any):
        customer = {
            "first_name": getattr(order, "customer_first_name"),
            "last_name": getattr(order, "customer_last_name"),
            "email": getattr(order, "customer_email"),
            "phone": getattr(order, "customer_phone"),
            "address": getattr(order, "customer_address"),
            "city": getattr(order, "customer_city"),
            "state": getattr(order, "customer_state"),
            "country": getattr(order, "customer_country"),
            "zip_code": getattr(order, "customer_zip_code"),
        }
        return {
            "id": getattr(order, "id"),
            "user_id": getattr(order, "user_id", None),
            "status": getattr(order, "status"),
            "placed_at": getattr(order, "placed_at"),
            "eta_at": getattr(order, "eta_at"),
            "items": [self.order_item_dict(item) for item in getattr(order, "items", [])],
            "subtotal": getattr(order, "subtotal"),
            "delivery_fee": getattr(order, "delivery_fee"),
            "tax": getattr(order, "tax"),
            "total": getattr(order, "total"),
            "customer": customer,
            "payment_method": getattr(order, "payment_method"),
            "payment_detail": getattr(order, "payment_detail", None),
        }

    def create_order(self, payload: Any, user_id: Optional[str] = None):
        self.require_models("MenuItem", "Order", "OrderItem")
        data = payload.dict() if hasattr(payload, "dict") else dict(payload)
        items = data["items"]
        customer = data["customer"]
        payment = data["payment"]

        if len({item["menu_item_id"] for item in items}) != len(items):
            raise CoreError(400, "Duplicate menu items must be combined into one quantity")

        subtotal = Decimal("0")
        order_items = []
        for requested in items:
            menu_item = (
                self.db.query(self.MenuItem)
                .filter(self.MenuItem.id == requested["menu_item_id"])
                .first()
            )
            if not menu_item:
                raise CoreError(404, "Menu item not found: " + requested["menu_item_id"])
            if hasattr(menu_item, "is_available") and not menu_item.is_available:
                raise CoreError(409, "Menu item is unavailable: " + menu_item.name)

            price = self.money(Decimal(str(menu_item.price)))
            quantity = requested["quantity"]
            subtotal += price * quantity
            order_items.append(
                {
                    "menu_item_id": menu_item.id,
                    "name": menu_item.name,
                    "price": price,
                    "quantity": quantity,
                    "image": getattr(menu_item, "image", None),
                }
            )

        subtotal = self.money(subtotal)
        delivery_fee = (
            Decimal("0")
            if subtotal >= self.FREE_DELIVERY_ABOVE
            else self.DELIVERY_FEE
        )
        tax = self.money(subtotal * self.TAX_RATE)
        total = self.money(subtotal + delivery_fee + tax)

        try:
            from datetime import datetime, timedelta

            placed_at = datetime.utcnow()
            eta_at = placed_at + timedelta(minutes=35)
            order_id = "FD" + str(uuid.uuid4().int)[0:6]
            while self.db.query(self.Order).filter(self.Order.id == order_id).first():
                order_id = "FD" + str(uuid.uuid4().int)[0:6]

            order = self.Order(
                id=order_id,
                user_id=user_id,
                status="placed",
                placed_at=placed_at,
                eta_at=eta_at,
                subtotal=subtotal,
                delivery_fee=delivery_fee,
                tax=tax,
                total=total,
                customer_first_name=customer["first_name"],
                customer_last_name=customer["last_name"],
                customer_email=customer["email"],
                customer_phone=customer["phone"],
                customer_address=customer["address"],
                customer_city=customer["city"],
                customer_state=customer["state"],
                customer_country=customer["country"],
                customer_zip_code=customer["zip_code"],
                payment_method=payment["method"],
                payment_detail=payment.get("detail"),
            )
            self.db.add(order)
            self.db.flush()

            for line in order_items:
                self.db.add(
                    self.OrderItem(
                        order_id=order.id,
                        menu_item_id=line["menu_item_id"],
                        name=line["name"],
                        price=line["price"],
                        quantity=line["quantity"],
                        image=line["image"],
                    )
                )
            self.db.commit()
            self.db.refresh(order)
            return self.order_dict(order)
        except IntegrityError as exc:
            self.db.rollback()
            raise CoreError(409, "Order conflicts with existing data") from exc
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to create order") from exc

    def get_order(self, order_id: str, user_id: Optional[str] = None, is_admin: bool = False):
        self.require_models("Order")
        order = self.db.query(self.Order).filter(self.Order.id == order_id).first()
        if not order:
            raise CoreError(404, "Order not found")
        if not is_admin and user_id is not None:
            if getattr(order, "user_id", None) != user_id:
                raise CoreError(403, "You are not authorized to access this order")
        return self.order_dict(order)

    def order_page(
        self,
        page: int,
        page_size: int,
        user_id: Optional[str] = None,
        status: Optional[str] = None,
        search: Optional[str] = None,
    ):
        self.require_models("Order")
        try:
            query = self.db.query(self.Order)
            if user_id is not None:
                query = query.filter(self.Order.user_id == user_id)
            if status:
                query = query.filter(self.Order.status == status)
            if search:
                pattern = "%" + search.strip() + "%"
                query = query.filter(
                    (self.Order.id.ilike(pattern))
                    | (self.Order.customer_phone.ilike(pattern))
                    | (self.Order.customer_email.ilike(pattern))
                )
            total = query.count()
            rows = (
                query.order_by(self.Order.placed_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
                .all()
            )
            pages = max(1, math.ceil(total / page_size)) if total else 0
            return {
                "items": [self.order_dict(row) for row in rows],
                "total": total,
                "page": page,
                "page_size": page_size,
                "pages": pages,
            }
        except SQLAlchemyError as exc:
            raise CoreError(500, "Unable to retrieve orders") from exc

    def update_order(self, order_id: str, payload: Any):
        self.require_models("Order")
        order = self.db.query(self.Order).filter(self.Order.id == order_id).first()
        if not order:
            raise CoreError(404, "Order not found")
        data = payload.dict(exclude_unset=True) if hasattr(payload, "dict") else dict(payload)
        try:
            for field, value in data.items():
                setattr(order, field, value)
            self.db.commit()
            self.db.refresh(order)
            return self.order_dict(order)
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to update order") from exc

    def delete_order(self, order_id: str):
        self.require_models("Order")
        order = self.db.query(self.Order).filter(self.Order.id == order_id).first()
        if not order:
            raise CoreError(404, "Order not found")
        try:
            self.db.delete(order)
            self.db.commit()
            return {"deleted": True, "id": order_id}
        except SQLAlchemyError as exc:
            self.db.rollback()
            raise CoreError(500, "Unable to delete order") from exc