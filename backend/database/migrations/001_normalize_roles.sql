BEGIN;

DO $$
DECLARE
    old_role_id BIGINT;
    canonical_role_id BIGINT;
    role_pair RECORD;
BEGIN
    FOR role_pair IN
        SELECT *
        FROM (VALUES
            ('owner', 'admin'),
            ('staff_admin', 'pengguna')
        ) AS role_names(old_name, new_name)
    LOOP
        SELECT id INTO old_role_id
        FROM roles
        WHERE role_name = role_pair.old_name;

        IF old_role_id IS NULL THEN
            CONTINUE;
        END IF;

        SELECT id INTO canonical_role_id
        FROM roles
        WHERE role_name = role_pair.new_name;

        IF canonical_role_id IS NULL THEN
            UPDATE roles
            SET role_name = role_pair.new_name
            WHERE id = old_role_id;
        ELSE
            UPDATE users
            SET role_id = canonical_role_id
            WHERE role_id = old_role_id;

            DELETE FROM roles
            WHERE id = old_role_id;
        END IF;
    END LOOP;

    INSERT INTO roles (role_name)
    VALUES ('admin'), ('pengguna')
    ON CONFLICT (role_name) DO NOTHING;
END $$;

COMMIT;
