export interface StoreUser {
    id: number;
    username: string;
    email: string;
    password: string;
    phone: string;
    role: string;
    created_at?: string;
}

export interface StoreProduct {
    id: string;
    category: string;
    brand: string;
    model: string;
    specs: string;
    price: number;
    section?: string | null;
    image?: string | null;
    cpu?: string | null;
    ram?: string | null;
    ssd?: string | null;
    display?: string | null;
    created_at?: string;
    updated_at?: string | null;
}

export interface JWTPayload {
    id: number;
    username: string;
    email: string;
    role: string;
    phone: string;
}

export interface AuditEntry {
    ts: string;
    action: string;
    actor?: string;
    detail?: string;
}
