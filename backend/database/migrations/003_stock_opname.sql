BEGIN;

CREATE TABLE IF NOT EXISTS stock_opnames (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    opname_code VARCHAR(60) NOT NULL UNIQUE,
    opname_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    user_id BIGINT NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_opname_details (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    stock_opname_id BIGINT NOT NULL REFERENCES stock_opnames(id),
    item_id BIGINT NOT NULL REFERENCES items(id),
    system_stock NUMERIC(14,3) NOT NULL,
    physical_stock NUMERIC(14,3) NOT NULL,
    difference NUMERIC(14,3) GENERATED ALWAYS AS (physical_stock - system_stock) STORED,
    reason TEXT,
    CONSTRAINT check_opname_system_stock CHECK (system_stock >= 0),
    CONSTRAINT check_opname_physical_stock CHECK (physical_stock >= 0),
    CONSTRAINT unique_opname_item UNIQUE (stock_opname_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_stock_opnames_date ON stock_opnames(opname_date);
CREATE INDEX IF NOT EXISTS idx_stock_opname_details_item ON stock_opname_details(item_id);

COMMIT;
