CREATE TABLE medication (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL UNIQUE,
    requires_prescription BOOLEAN NOT NULL DEFAULT false,
    stock_quantity  INTEGER NOT NULL
);

CREATE TABLE "order" (
    id                  TEXT PRIMARY KEY,
    customer_full_name  TEXT NOT NULL,
    order_date          DATE NOT NULL
);

CREATE TABLE order_position (
    id                TEXT PRIMARY KEY,
    order_id          TEXT NOT NULL,
    medication_id     TEXT NOT NULL,
    count             INTEGER NOT NULL,
    prescription_confirmed BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE app_state (
    id SERIAL PRIMARY KEY,
    business_date DATE NOT NULL DEFAULT current_date
);

INSERT INTO app_state (id, business_date) 
VALUES (1, current_date);

INSERT INTO medication (id, name, requires_prescription, stock_quantity)
VALUES
  ('med-001', 'Парацетамол', false, 100),
  ('med-002', 'Ибупрофен', false, 80),
  ('med-003', 'Амоксициллин', true, 50),
  ('med-004', 'Аспирин', false, 120),
  ('med-005', 'Омепразол', false, 60),
  ('med-006', 'Анальгин', false, 90),
  ('med-007', 'Цефтриаксон', true, 30),
  ('med-008', 'Лоратадин', false, 70);