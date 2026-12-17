# Brown Magic · TPV

Prototipo táctil con el catálogo público de [Brown Magic](https://wa.otronodo.com/brownmagic). Incluye seis galletas, 25 tamaños de caja y siete bebidas. Precios de cajas según la tarifa de Brown Magic. Logo e ilustraciones originales del catálogo y cinco ilustraciones generadas para los nuevos cafés, sin sincronización con producción. Las imágenes y la marca pertenecen a sus titulares.

## Bebidas

La carta de Brown Magic incluye espresso 2,20 €, espresso doble 2,90 €, cortado 2,40 €, americano 2,40 €, café con leche 2,70 € y cappuccino 2,90 €. Descafeinado suma 0,20 €. Leche entera y sin lactosa incluidas. Avena o almendra suman 0,40 €. Ambos recargos se pueden combinar. El chocolate caliente tiene el precio provisional de 3,00 €.

## Cajas

Usá «Elegir caja» en Todos o Cajas para seleccionar de 6 a 30 galletas. Se mantienen los tres accesos directos. El precio va de 10 € a 43 € en pasos de 1,50 € hasta 28 unidades. Las cajas de 29 y 30 cuestan 44 € y 45 €. Para cada caja, seleccioná las unidades de cada sabor. «Completar» asigna el resto al sabor elegido. El botón + del ticket duplica esa combinación. «Editar una caja» modifica una sola copia. Las galletas sueltas mantienen su precio individual.

## Galletas por sabor

Mi día suma galletas sueltas y en cajas para cada uno de los seis sabores. Las ventas anuladas quedan fuera del recuento. Las cajas vendidas antes de esta actualización figuran sin desglose. Las nuevas columnas del CSV contienen las unidades netas por sabor para cada venta. Los precios de las cajas son independientes del reparto de sabores.

## Probar una venta

1. Tocá dos veces The Original, una vez Black Magic y una vez Espresso y confirmá la opción normal sin leche. El total debe ser 7,60 €.
2. Pulsá Cobrar y seleccioná 20 €. La caja indica 12,40 € de cambio.
3. Confirmá la venta y pulsá Nueva venta. Abrí Mi día para revisar el registro.
4. Tocá una venta para consultar el detalle o anularla. El botón CSV exporta el día seleccionado.

En Chrome para Android se puede añadir a la pantalla de inicio. Abrí la página con internet la primera vez y esperá a que se guarden los recursos para utilizarla sin conexión. Si Chrome borra los datos del sitio se pierden la demo y los movimientos todavía pendientes de envío.

El TPV registra ventas. El procesamiento de pagos y la emisión de facturas quedan fuera de la aplicación. Los importes se calculan en céntimos. La hora y la fecha se toman del dispositivo. Las cajas se cuentan por unidad. Los registros de la demo se guardan en localStorage del navegador y no se comparten entre dispositivos. Usá una sola pestaña y datos de prueba.

## Desarrollo

Sitio estático sin compilación. Para probar en local, ejecutá `python3 -m http.server 4217 --bind 127.0.0.1` y abrí http://127.0.0.1:4217/. Para desplegar una actualización, incrementá el identificador de caché de sw.js. Mantené juntas las rutas relativas de los archivos.

Tipografías DM Sans y Fraunces. Iconos de Lucide. Licencias incluidas en licenses/.

## Cierre diario

En «Mi día», elegí «Abrir caja» y anotá el efectivo inicial, incluso si es cero. Se puede cargar después de la primera venta. El efectivo esperado suma el fondo y los importes netos de las ventas en efectivo vigentes de la fecha elegida. No contempla retiradas ni aportes posteriores. En «Cerrar caja» podés ingresar el efectivo contado para comprobar la diferencia. Reabrir permite corregir el fondo, cobrar o anular ventas y requiere un nuevo cierre. La caja vinculada sincroniza estos datos con Supabase.


## Histórico privado

Abrí conectar.html o, en Mi día, tocá Conectar e ingresá la clave de caja en una sola tablet. La clave de consulta sirve para otros dispositivos. Cada clave y la copia del histórico quedan guardadas en el almacenamiento local del navegador, compartido por las páginas del mismo origen. Usá dispositivos de confianza. Para quitar la copia privada, vaciá el ticket, esperá a que no haya envíos pendientes y tocá el estado de conexión y Desvincular dispositivo. Conservá la clave fuera del navegador.

Solo al vincular la primera caja con el histórico vacío se pueden importar los registros locales. Importá únicamente si todos corresponden a operaciones reales. La demo conserva su propia copia.

El servidor registra los movimientos en brownmagic.journal con identificadores de evento únicos. La vista privada brownmagic.daily resume los importes por método, el fondo y el recuento en céntimos. La única función expuesta para el TPV es bm_tpv_sync. Requiere una clave de dispositivo aleatoria de 256 bits y usa su huella SHA-256 para decidir los permisos. Nunca publiques las claves de dispositivo. El cliente usa la clave anónima pública del catálogo.

La migración db/001.sql se ejecuta una sola vez con psql y las variables writer_hash y reader_hash. La rotación de un acceso requiere reemplazar su huella en brownmagic.devices y volver a vincular el dispositivo. Verificá antes que no queden ventas pendientes. El histórico local completo está sujeto al límite de almacenamiento del navegador.
