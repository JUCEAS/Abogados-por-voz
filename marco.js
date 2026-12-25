// La app no se muestra dentro de otra página: así nadie puede poner botones falsos encima
if(self!==top&&location.hostname.endsWith('github.io')){document.documentElement.innerHTML='<body><p style="font:18px sans-serif;padding:24px">Abra la app en su propia ventana.</p></body>';window.stop();throw Error('marco')}
