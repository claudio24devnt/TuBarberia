-- Datos iniciales opcionales. Edítalos con los barberos y servicios reales.
insert into public.barbers (name, phone, color) values
  ('Barbero 1', null, '#c08a3e'),
  ('Barbero 2', null, '#5b7c6f');

insert into public.services (name, description, duration_min, price) values
  ('Corte clásico', 'Tijera y máquina, lavado incluido.', 30, 12000),
  ('Fade', 'Degradado a navaja con terminación.', 45, 15000),
  ('Barba', 'Perfilado, toalla caliente y aceite.', 30, 9000),
  ('Corte + barba', 'El combo completo.', 60, 19000);
