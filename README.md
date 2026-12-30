# Pedidos a proveedores

## Modo demo

[Abrir el proyecto en StackBlitz](https://stackblitz.com/github/lukasscriboni/App-para-pedidos/tree/main).
Con `npm run dev` y ambas variables de Supabase ausentes, la planilla se abre con datos de ejemplo.
Usá «Cambiar a jefe» o «Cambiar a empleado» para probar ambos perfiles. Los cambios se conservan
solo mientras la página está abierta. Recargar restablece los ejemplos. No hay envíos, avisos ni
sincronización con otros dispositivos.

## Configuración con Supabase

La versión de producción requiere Node.js 20+ y un proyecto Supabase propio.
1. Ejecutar `npm install`.
2. Ejecutar `supabase/schema.sql` en SQL Editor de un proyecto nuevo.
3. Crear dos usuarios en Authentication > Users. Asignar sus UUID reales en SQL: `insert into public.profiles(id,role) values ('UUID_EMPLEADOS','empleado'),('UUID_JEFE','jefe');` (reemplazar ambos marcadores).
4. Copiar `.env.example` a `.env.local` y completar URL y clave pública anon de Supabase. Nunca usar service_role en el cliente.
5. `npm run dev` y abrir http://localhost:3000. Crear proveedores y productos desde la interfaz.
6. Para acceso remoto, desplegar en un host Next.js con HTTPS y las mismas variables públicas.

Pruebas sugeridas: abrir dos sesiones separadas, agregar el mismo producto, comprobar acumulación, enviar, modificar sin reenviar, marcar visto, verificar bloqueo de empleados, desbloquear, cerrar e inspeccionar historial.

Limitaciones: prototipo no probado contra Supabase. Los avisos actuales requieren que la aplicación del jefe esté abierta y permisos de notificación; falta implementar Web Push de servidor para avisos con la app cerrada. PWA básica sin modo offline. El historial conserva nombres de productos, pero el nombre del proveedor se consulta del catálogo actual. Ambos perfiles administran catálogo y proveedores. La interfaz selecciona un proveedor por vez.
