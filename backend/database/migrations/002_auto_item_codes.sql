BEGIN;

CREATE SEQUENCE IF NOT EXISTS item_code_seq START WITH 1;

SELECT setval(
    'item_code_seq',
    GREATEST(
        COALESCE((SELECT MAX(id) FROM items), 0),
        COALESCE((
            SELECT MAX(substring(code FROM '^BRG-([0-9]+)$')::BIGINT)
            FROM items
        ), 0)
    ) + 1,
    FALSE
);

COMMIT;
