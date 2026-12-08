from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field, validator


class ORMModel(BaseModel):
    class Config:
        orm_mode = True
        from_attributes = True


class MenuItemCreate(BaseModel):
    id: Optional[str] = Field(default=None, max_length=100)
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=30)
    category_label: str = Field(min_length=2, max_length=50)
    price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    description: str = Field(min_length=1, max_length=1000)
    image: str = Field(min_length=1, max_length=500)
    rating: Decimal = Field(default=Decimal("0"), ge=0, le=5)
    eta: str = Field(default="25 mins", max_length=50)
    is_available: bool = True

    @validator("id")
    def validate_id(cls, value):
        if value is not None:
            value = value.strip()
            if not value:
                return None
        return value

    @validator("category")
    def normalize_category(cls, value):
        return value.strip().lower()


class MenuItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    category: Optional[str] = Field(default=None, min_length=2, max_length=30)
    category_label: Optional[str] = Field(default=None, min_length=2, max_length=50)
    price: Optional[Decimal] = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    description: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    image: Optional[str] = Field(default=None, min_length=1, max_length=500)
    rating: Optional[Decimal] = Field(default=None, ge=0, le=5)
    eta: Optional[str] = Field(default=None, max_length=50)
    is_available: Optional[bool] = None

    @validator("category")
    def normalize_category(cls, value):
        return value.strip().lower() if value is not None else None


class MenuItemRead(ORMModel):
    id: str
    name: str
    category: str
    category_label: str
    price: Decimal
    description: str
    image: str
    rating: Decimal
    eta: str
    is_available: bool


class MenuItemPage(ORMModel):
    items: List[MenuItemRead]
    total: int
    page: int
    page_size: int
    pages: int


class OrderItemCreate(BaseModel):
    menu_item_id: str = Field(min_length=1, max_length=100)
    quantity: int = Field(default=1, ge=1, le=20)


class CustomerInput(BaseModel):
    first_name: str = Field(min_length=2, max_length=50)
    last_name: str = Field(min_length=1, max_length=50)
    email: str = Field(min_length=3, max_length=254)
    phone: str = Field(min_length=10, max_length=20)
    address: str = Field(min_length=6, max_length=300)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    country: str = Field(min_length=2, max_length=100)
    zip_code: str = Field(min_length=3, max_length=10)

    @validator("email")
    def validate_email(cls, value):
        value = value.strip()
        if "@" not in value or "." not in value.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required")
        return value

    @validator("phone")
    def validate_phone(cls, value):
        digits = "".join(character for character in value if character.isdigit())
        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]
        if len(digits) != 10:
            raise ValueError("A valid 10-digit phone number is required")
        return digits


class PaymentInput(BaseModel):
    method: str = Field(min_length=2, max_length=20)
    detail: Optional[str] = Field(default=None, max_length=300)

    @validator("method")
    def validate_method(cls, value):
        allowed = {"cod", "upi", "gpay", "phonepe", "paytm", "card"}
        value = value.strip().lower()
        if value not in allowed:
            raise ValueError("Payment method must be one of: " + ", ".join(sorted(allowed)))
        return value


class OrderCreate(BaseModel):
    items: List[OrderItemCreate] = Field(min_items=1, max_items=50)
    customer: CustomerInput
    payment: PaymentInput


class OrderUpdate(BaseModel):
    status: Optional[str] = Field(
        default=None,
        description="placed, preparing, out_for_delivery, delivered, or cancelled",
    )
    eta_at: Optional[datetime] = None

    @validator("status")
    def validate_status(cls, value):
        if value is None:
            return None
        allowed = {"placed", "preparing", "out_for_delivery", "delivered", "cancelled"}
        value = value.strip().lower()
        if value not in allowed:
            raise ValueError("Invalid order status")
        return value


class OrderItemRead(ORMModel):
    menu_item_id: str
    name: str
    price: Decimal
    quantity: int
    image: Optional[str] = None


class OrderRead(ORMModel):
    id: str
    user_id: Optional[str] = None
    status: str
    placed_at: datetime
    eta_at: datetime
    items: List[OrderItemRead] = []
    subtotal: Decimal
    delivery_fee: Decimal
    tax: Decimal
    total: Decimal
    customer: CustomerInput
    payment_method: str
    payment_detail: Optional[str] = None


class OrderPage(ORMModel):
    items: List[OrderRead]
    total: int
    page: int
    page_size: int
    pages: int


class DeleteResponse(BaseModel):
    deleted: bool = True
    id: str
