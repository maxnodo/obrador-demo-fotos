# Brown Magic · Caja de prueba

Prototipo táctil con el catálogo público de [Brown Magic](https://wa.otronodo.com/brownmagic). Incluye seis galletas, 25 tamaños de caja y dos bebidas. Precios de cajas según la tarifa de Brown Magic. Logo e ilustraciones corresponden a una copia del catálogo, sin sincronización con producción. Las imágenes y la marca pertenecen a sus titulares.

## Cajas

Usá «Elegir caja» en Todos o Cajas para seleccionar de 6 a 30 galletas. Se mantienen los tres accesos directos. El precio va de 10 € a 43 € en pasos de 1,50 € hasta 28 unidades. Las cajas de 29 y 30 cuestan 44 € y 45 €. El botón + del ticket agrega otra caja del mismo tamaño. Las galletas sueltas mantienen su precio individual.

## Probar una venta

1. Tocá dos veces The Original, una vez Black Magic y una vez Espresso. El total debe ser 7,60 €.
2. Pulsá Cobrar y seleccioná 20 €. La caja indica 12,40 € de cambio.
3. Confirmá la venta y pulsá Nueva venta. Abrí Mi día para revisar el registro.
4. Tocá una venta para consultar el detalle o anularla. El botón CSV exporta el día seleccionado.

En Chrome para Android se puede añadir a la pantalla de inicio. Abrí la página con internet la primera vez y esperá a que se guarden los recursos para utilizarla sin conexión. Si Chrome borra los datos del sitio se pierde el historial.

Es una simulación. No procesa pagos, emite facturas ni registra ventas en el comercio. Los importes se calculan en céntimos. La hora y la fecha se toman del dispositivo. Las cajas se cuentan por unidad. Los registros de la demo se guardan en localStorage del navegador y no se comparten entre dispositivos. Usá una sola pestaña y datos de prueba.

## Desarrollo

Sitio estático sin compilación. Para probar en local, ejecutá `python3 -m http.server 4217 --bind 127.0.0.1` y abrí http://127.0.0.1:4217/. Para desplegar una actualización, incrementá el identificador de caché de sw.js. Mantené juntas las rutas relativas de los archivos.

Tipografías DM Sans y Fraunces. Iconos de Lucide. Licencias incluidas en licenses/.
