// ===== Jóvenes: datos por grupo de edad, quiz y ruta de ayuda =====
// Se carga antes que app.js y usa sus utilidades (fmtData, htmlSeguro, DELITO_POR_ID) solo
// cuando app.js llama a renderJovenes(). Las tarjetas de canales salen de guia.js.

// canales que solo usa esta sección (revisados en diciembre de 2026)
Object.assign(CANALES,{
 salud:{icono:"M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10zM9 11h6M12 8v6",marca:"192 · opción 4",nombre:"Salud mental · Ministerio de Salud",texto:"Orientación psicológica gratuita. Marca 192 y elige la opción 4.",href:"tel:192",web:"https://minsalud.gov.co/salud/publica/salud-mental/Paginas/linea-106.aspx"},
 defensoria:{icono:"M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",marca:"En línea",nombre:"Defensoría del Pueblo · defensa pública",texto:"Si no puedes pagar un abogado, la Defensoría asigna un defensor público gratuito.",href:"https://www.defensoria.gov.co/"}
});

const QUIZ_JOVENES=[
 {texto:"Un conocido te ofrece 200.000 pesos por recibir una transferencia en tu cuenta y pasarla enseguida a otra.",
  opciones:["Acepto: es plata fácil y no hago nada malo","Acepto solo una vez","Digo que no y no presto mi cuenta"],correcta:2,
  porque:"Esa plata suele venir de estafas o extorsiones. La cuenta está a tu nombre, así que la investigación empieza por ti."},
 {texto:"Alguien con quien chateabas te amenaza con publicar una foto íntima tuya si no le pagas.",
  opciones:["Le pago para que la borre","No pago, guardo las pruebas, lo bloqueo y lo denuncio","Borro el chat y hago como si nada"],correcta:1,
  porque:"Pagar no garantiza nada y suele traer más exigencias. Los pantallazos sirven como prueba. Denuncia en el CAI Virtual o en el 122 y cuéntale a alguien de confianza. No es tu culpa."},
 {texto:"En una fiesta, un amigo te pide que le guardes una pistola en tu maleta «solo un rato».",
  opciones:["Le digo que no","Se la guardo, es mi amigo","La guardo pero no la toco"],correcta:0,
  porque:"Llevar un arma de fuego sin permiso es un delito aunque no sea tuya ni la uses. Si la Policía la encuentra, la responsabilidad es de quien la carga."},
 {texto:"Te ofrecen buena plata por llevar un paquete a otro barrio sin decirte qué tiene.",
  opciones:["Lo llevo sin preguntar","Pregunto qué es y, si me dicen que nada malo, lo llevo","No lo llevo y, si me presionan, pido ayuda"],correcta:2,
  porque:"Así empiezan el microtráfico y el reclutamiento: primero un favor y luego no te dejan salir. Si te presionan, llama al 141 del ICBF o al 123."},
 {texto:"Un reto viral pide rayar un bus y subir el video.",
  opciones:["Lo hago, todos lo están haciendo","Lo hago sin mostrar la cara","No lo hago"],correcta:2,
  porque:"Dañar bienes ajenos o públicos puede ser delito y el video es una prueba. Los likes pasan; un proceso no."},
 {texto:"Te roban el celular en la calle con un cuchillo.",
  opciones:["Persigo al ladrón","Me pongo a salvo, bloqueo la línea y el equipo y denuncio","No hago nada porque no sirve"],correcta:1,
  porque:"Tu vida vale más que el celular. Pide al operador bloquear la SIM y el IMEI, cambia tus claves y denuncia en ADenunciar: cada denuncia ayuda a ubicar dónde pasa."},
 {texto:"Te llega un mensaje del «banco» que dice que tu cuenta fue bloqueada y te pide el código que te acaba de llegar por SMS.",
  opciones:["Le envío el código para desbloquearla","No comparto el código y llamo al banco por su línea oficial","Le envío solo la mitad del código"],correcta:1,
  porque:"Ningún banco pide códigos ni claves por mensaje. Con ese código pueden entrar a tu cuenta. Llama al número que aparece en la app o en la tarjeta."},
 {texto:"Una página en redes ofrece trabajo desde casa ganando un millón a la semana, pero primero hay que pagar 50.000 pesos de «inscripción».",
  opciones:["Pago, es poca plata para lo que voy a ganar","Pago y luego invito a mis amigos","No pago: un empleo de verdad no cobra por contratarte"],correcta:2,
  porque:"Cobrar por adelantado es la señal más común de estafa. Si ya pagaste, guarda los comprobantes y denuncia en ADenunciar."},
 {texto:"Un compañero te muestra una «inversión» que duplica la plata en un mes si metes a más personas.",
  opciones:["No entro: si depende de meter gente, es una pirámide","Entro con poquito para probar","Entro y meto a mi familia para ganar más rápido"],correcta:0,
  porque:"Las pirámides pagan a los primeros con la plata de los nuevos y siempre se caen. Quien invita a otros también puede terminar señalado."},
 {texto:"Un vecino te vende un celular de alta gama casi regalado, sin caja ni factura.",
  opciones:["Lo compro, es una ganga","No lo compro: puede ser robado","Lo compro y le cambio la carcasa"],correcta:1,
  porque:"Comprar algo robado sabiendo o sospechando que lo es puede ser delito (receptación). Además, los equipos reportados se bloquean."},
 {texto:"Te ofrecen una moto a mitad de precio, «con papeles después».",
  opciones:["La compro y arreglo los papeles luego","La compro pero solo la uso en el barrio","No la compro sin revisar el RUNT y los documentos"],correcta:2,
  porque:"Las motos baratas sin papeles suelen ser robadas. Si te encuentran con ella pueden inmovilizarla y abrirte un proceso."},
 {texto:"Un adulto que conociste en un juego en línea te manda regalos y te pide que no le cuentes a nadie y que le mandes fotos.",
  opciones:["Le mando fotos, es buena gente","Dejo de hablarle, guardo los mensajes y se lo cuento a un adulto de confianza","Le pido más regalos antes de mandarle algo"],correcta:1,
  porque:"Pedir secreto y fotos es la forma típica de engañar a menores. Es un delito de quien lo hace. Denuncia en el CAI Virtual o llama al 141."},
 {texto:"Te llega por WhatsApp un video íntimo de una compañera.",
  opciones:["Lo reenvío al grupo","No lo reenvío, lo borro y le aviso a ella o a un adulto","Lo guardo por si acaso"],correcta:1,
  porque:"Difundir contenido íntimo sin permiso causa un daño enorme y puede ser delito. Cada reenvío multiplica el daño."},
 {texto:"Alguien crea un perfil falso con tus fotos y escribe insultos a otras personas.",
  opciones:["Creo otro perfil para responderle","Lo ignoro","Reporto el perfil, guardo pantallazos y denuncio en el CAI Virtual"],correcta:2,
  porque:"Suplantar a alguien en internet puede ser delito. Los pantallazos con fecha y enlace ayudan a la investigación."},
 {texto:"Tu novio o novia te revisa el celular, te prohíbe salir con tus amigos y se enoja si no respondes rápido.",
  opciones:["Es normal, lo hace porque me quiere","Lo hablo con alguien de confianza y busco orientación","Hago todo lo que me pide para que no se enoje"],correcta:1,
  porque:"El control y los celos son formas de violencia y suelen empeorar. La Línea 155 orienta gratis las 24 horas."},
 {texto:"Recibes una llamada: «tenemos a tu hermano, consigna ya o le pasa algo». Se oye a alguien llorar.",
  opciones:["Consigno de inmediato","Cuelgo, llamo directamente a mi hermano y, si es falso, llamo al 165","Les doy datos de mi familia para negociar"],correcta:1,
  porque:"El falso secuestro busca asustarte para que pagues rápido. Confirma con la persona y reporta al Gaula en el 165."},
 {texto:"Tu familia necesita plata y alguien ofrece un préstamo «gota a gota» sin papeles, con cobro diario.",
  opciones:["Lo pido, es rápido","Busco opciones legales y, si ya hay amenazas, llamo al 165","Lo pido y escondo de dónde viene"],correcta:1,
  porque:"Esos préstamos cobran intereses ilegales y suelen terminar en amenazas. Las amenazas y la extorsión se denuncian ante el Gaula."},
 {texto:"Te ofrecen trabajo en otro país con pasaje pagado, pero te piden que no le cuentes a tu familia y que entregues tu pasaporte al llegar.",
  opciones:["Acepto, es una gran oportunidad","Acepto y les cuento después","No acepto y consulto la línea contra la trata: 01 8000 52 20 20"],correcta:2,
  porque:"Pedir secreto y quedarse con tus documentos son señales de trata de personas. Verifica siempre la empresa y la oferta."},
 {texto:"Una amiga te dice que la invitaron a «modelar por cámara» desde una casa, con buena paga y sin contarle a nadie.",
  opciones:["Le digo que pregunte y lo verifique con un adulto de confianza","Le digo que vaya, que es plata fácil","Le digo que vaya y me consiga un cupo"],correcta:0,
  porque:"Muchas ofertas así terminan en explotación sexual. Si es menor de edad, nunca es un trabajo: es un delito de quien la recluta."},
 {texto:"Un conocido te pide prestada tu cédula «para un trámite».",
  opciones:["Se la presto","No se la presto","Le mando foto por ambos lados"],correcta:1,
  porque:"Con tu documento pueden abrir cuentas, sacar créditos o líneas a tu nombre, y las deudas o los delitos quedan a tu nombre."},
 {texto:"Te piden registrar una línea de celular a tu nombre para otra persona a cambio de plata.",
  opciones:["Acepto, no es nada","No acepto","Acepto pero no doy mi dirección"],correcta:1,
  porque:"Las líneas a nombre de otros se usan para extorsiones y estafas. Si la usan para un delito, la investigación empieza por ti."},
 {texto:"En el colegio están grabando una pelea para subirla a redes.",
  opciones:["Grabo yo también","Animo para que siga","No grabo, busco a un profesor o pido ayuda"],correcta:2,
  porque:"Las peleas pueden dejar lesiones graves, que son delito. Grabar y difundir aumenta el daño a quien es agredido."},
 {texto:"Un grupo del curso se burla todos los días de un compañero y ahora lo hace por redes.",
  opciones:["Me uno para no quedar de último","Lo reporto al colegio y le hago saber al compañero que no está solo","No me meto"],correcta:1,
  porque:"El matoneo hace mucho daño y los colegios tienen la obligación de atenderlo. Una persona que apoya cambia mucho las cosas."},
 {texto:"Alguien te amenaza por redes: «te vamos a esperar a la salida».",
  opciones:["Respondo con otra amenaza","Guardo pantallazos, le cuento a un adulto y denuncio","Borro todo para no meterme en problemas"],correcta:1,
  porque:"Las amenazas son un delito. Las pruebas guardadas sirven para denunciar y para protegerte. Si hay peligro inmediato, llama al 123."},
 {texto:"Tus amigos quieren llevar navajas «por seguridad» a una fiesta.",
  opciones:["Llevo una también","No llevo y trato de convencerlos de no llevar","La llevo escondida"],correcta:1,
  porque:"Portar armas blancas está prohibido por el Código de Policía, con multa y decomiso. Además convierten una discusión en una tragedia."},
 {texto:"En una reunión te piden que les pases «un poquito» de droga a unos amigos porque tú sabes dónde comprar.",
  opciones:["Se la consigo, es un favor","No consigo ni reparto drogas","Se la consigo pero no cobro"],correcta:1,
  porque:"Vender, regalar o llevar drogas para otros es tráfico de estupefacientes, aunque no cobres. Así empiezan a usar a los jóvenes."},
 {texto:"Te ofrecen plata por avisar cuándo pasa la Policía por tu cuadra.",
  opciones:["Acepto, solo es mirar","No acepto","Acepto un tiempo y luego me salgo"],correcta:1,
  porque:"Ser «campanero» es parte del microtráfico. Una vez adentro es difícil salir. Si te presionan, llama al 141 o al 123."},
 {texto:"Un amigo se tomó varias cervezas y quiere llevarte en su moto.",
  opciones:["Me subo, son pocas cuadras","No me subo y le propongo dejar la moto","Me subo pero sin casco"],correcta:1,
  porque:"Manejar con alcohol multiplica el riesgo de accidente. Además trae multas altas, suspensión de la licencia e inmovilización."},
 {texto:"Tienes 16 años y te prestan una moto para dar una vuelta sin licencia.",
  opciones:["Doy la vuelta, sé manejar","No la manejo hasta tener licencia","La manejo solo de noche"],correcta:1,
  porque:"Sin licencia te pueden inmovilizar la moto y multar al dueño. Si hay un accidente, las consecuencias son mucho más graves."},
 {texto:"Encuentras una billetera con plata y documentos en la calle.",
  opciones:["Me quedo con la plata y boto el resto","La entrego completa a la Policía o al dueño","Me quedo con todo"],correcta:1,
  porque:"Quedarse con lo ajeno que encuentras puede ser delito. Devolverla completa es lo correcto y evita problemas."},
 {texto:"Ves que están robando a una persona en el bus.",
  opciones:["Me enfrento al ladrón","Me alejo, me pongo a salvo y llamo al 123 o aviso al conductor","Grabo y lo subo a redes con la cara del ladrón"],correcta:1,
  porque:"Enfrentar a alguien armado pone en riesgo tu vida. Tu testimonio y el aviso rápido ayudan más. La justicia por mano propia también es delito."},
 {texto:"Unos amigos quieren denunciar a un profesor por algo que no hizo, para que lo echen.",
  opciones:["Firmo la denuncia con ellos","No participo: una denuncia falsa es un delito","Firmo pero sin poner mi nombre completo"],correcta:1,
  porque:"Denunciar falsamente es un delito y le hace daño a una persona inocente. Si hay un problema real, se cuenta tal como pasó."},
 {texto:"Alguien hizo un montaje con inteligencia artificial que muestra a una compañera desnuda.",
  opciones:["Lo comparto, total no es real","No lo comparto, lo reporto y le aviso a un adulto","Lo guardo"],correcta:1,
  porque:"Aunque sea falso, el daño es real. Crear o difundir esos montajes puede ser delito y la víctima puede denunciar."},
 {texto:"Un amigo te dice que ya no quiere vivir y te pide que no le cuentes a nadie.",
  opciones:["Guardo el secreto","Le digo que no está solo y busco ayuda: 123 o la línea 192, opción 4","Le digo que no exagere"],correcta:1,
  porque:"Cuando una vida está en riesgo, pedir ayuda no es traicionar. Acompáñalo y busca a un adulto de confianza de inmediato."},
 {texto:"Te enteras de que un vecino le pega a su hijo pequeño.",
  opciones:["No me meto, es su familia","Lo cuento a un adulto de confianza o llamo al 141 del ICBF","Lo publico en redes"],correcta:1,
  porque:"La violencia contra niños es un delito. El ICBF recibe reportes las 24 horas y puedes pedir que no revelen tu nombre."},
 {texto:"En tu casa hay gritos y golpes con frecuencia y tienes miedo.",
  opciones:["Lo aguanto en silencio","Busco a un adulto de confianza y, si hay peligro, llamo al 123 o al 141","Me voy de la casa sin avisar a nadie"],correcta:1,
  porque:"La violencia intrafamiliar es un delito y no es tu culpa. Hay instituciones que protegen a los menores y a su familia."},
 {texto:"Un amigo te pide tu usuario y contraseña de la plataforma del colegio para «subir una tarea».",
  opciones:["Se la doy, es mi amigo","No la doy y, si ya la di, la cambio","Se la doy y la cambio el otro año"],correcta:1,
  porque:"Con tu cuenta pueden hacer cosas a tu nombre. Entrar a la cuenta de otra persona sin permiso es un delito."},
 {texto:"Sabes la contraseña del correo de tu ex y te dan ganas de entrar a ver sus mensajes.",
  opciones:["Entro, nadie se va a enterar","No entro","Entro solo a mirar sin borrar nada"],correcta:1,
  porque:"Entrar sin permiso a una cuenta ajena es un delito informático, aunque sepas la clave y no cambies nada."},
 {texto:"Un amigo descarga y vende películas y series pirateadas, y te ofrece ser socio.",
  opciones:["Acepto, todo el mundo lo hace","No acepto","Acepto pero solo las vendo en el colegio"],correcta:1,
  porque:"Vender copias sin autorización viola los derechos de autor y puede ser delito. Hay formas legales de emprender."},
 {texto:"Unos amigos maltratan a un perro de la calle «para divertirse».",
  opciones:["Me río y grabo","Les digo que paren y, si siguen, aviso a la Policía","Me voy sin decir nada"],correcta:1,
  porque:"El maltrato animal es un delito en Colombia. Tu aviso puede salvar al animal."}
];
// cada ronda muestra 6 situaciones al azar, sin repetir las que este navegador ya vio hasta agotar las 40
const SITUACIONES_POR_RONDA=6;

const RUTAS_JOVENES={
 paso:{pasos:["Ponte a salvo. Si el peligro sigue, llama al 123.","Guarda las pruebas: pantallazos, mensajes, fotos o nombres de testigos.","Cuéntale a alguien de confianza para no pasar esto solo.","Denuncia: puedes hacerlo en línea, por teléfono o en persona.","Si fue violencia sexual, ve a urgencias de cualquier hospital lo antes posible, en lo posible en las primeras 72 horas: la atención es gratuita y no depende de que denuncies."],
  canales:["123","122","adenunciar","cai","155","141"]},
 presion:{pasos:["No estás solo y no es tu culpa: quien te presiona es quien comete el delito.","Habla con un adulto de confianza, un profesor o el orientador del colegio.","Guarda los mensajes y los nombres, si puedes hacerlo sin ponerte en riesgo.","Si tienes menos de 18 años, el ICBF te protege a ti y a tu familia."],
  canales:["141","123","165","salud"]},
 cometi:{pasos:["Busca primero orientación legal. Tienes derecho a un abogado y, si no puedes pagarlo, a un defensor público gratuito.","Los consultorios jurídicos de las universidades también orientan gratis.","Si tienes menos de 18 años, tienes derecho a que te acompañe tu familia o un defensor, y se aplica el sistema para adolescentes.","No hagas nada que empeore la situación ni involucre a más personas.","Si alguien está en peligro ahora mismo, llama al 123."],
  canales:["defensoria","141","salud"]},
 amigo:{pasos:["Escucha sin juzgar y cree lo que te cuenta.","No compartas su historia ni sus fotos con nadie más.","Ofrécete a acompañarlo a pedir ayuda; no lo obligues.","Si su vida corre peligro o habla de hacerse daño, llama al 123 de inmediato."],
  canales:["salud","141","155","123"]}
};

function renderJovenes(){
 const datos=window.INDECOL_JOVENES;
 const seccion=document.getElementById("jovenes");
 if(!seccion)return;
 document.getElementById("jvIndice").addEventListener("click",event=>{
  const boton=event.target.closest("[data-ir]");
  if(boton)document.getElementById(boton.dataset.ir).scrollIntoView({behavior:"smooth",block:"start"});
 });
 if(datos)iniciarDatosJovenes(datos);
 iniciarQuizJovenes();
 iniciarRutasJovenes();
}

// los números suben desde 0 hasta su valor exacto
// como el resto del sitio (ver movimientoReducido en app.js), se anima siempre
const MOVIMIENTO_JV=()=>!movimientoReducido.matches;
function contarJovenes(caja){
 caja.querySelectorAll("[data-contar]").forEach(elemento=>{
  const final=Number(elemento.dataset.contar),sufijo=elemento.dataset.sufijo||"";
  const escribir=valor=>{elemento.textContent=fmtData(valor)+sufijo};
  cancelAnimationFrame(elemento._jvCuadro);
  if(!MOVIMIENTO_JV()){escribir(final);return}
  const inicio=performance.now()+Number(elemento.dataset.espera||0),duracion=1300;
  const paso=ahora=>{
   const avance=Math.min(1,Math.max(0,(ahora-inicio)/duracion));
   escribir(Math.round(final*(1-Math.pow(1-avance,3))));
   if(avance<1)elemento._jvCuadro=requestAnimationFrame(paso);
  };
  escribir(0);
  elemento._jvCuadro=requestAnimationFrame(paso);
 });
}
// las animaciones arrancan cuando el bloque entra en pantalla y se repiten al volver a él
function animarJovenes(caja){
 caja.classList.remove("jv-vivo");
 void caja.offsetWidth;
 caja.classList.add("jv-vivo");
 contarJovenes(caja);
}
const observadorJovenes="IntersectionObserver" in window?new IntersectionObserver(entradas=>{
 entradas.forEach(entrada=>{
  const caja=entrada.target;
  if(entrada.isIntersecting&&entrada.intersectionRatio>=.25){if(!caja.classList.contains("jv-vivo"))animarJovenes(caja)}
  else if(!entrada.isIntersecting)caja.classList.remove("jv-vivo");
 });
},{threshold:[0,.25]}):null;

function iniciarDatosJovenes(datos){
 const nombre=id=>DELITO_POR_ID.get(id)?.name||id;
 const capturas=datos.crimes.find(item=>item.id.endsWith("-capturas"));
 const victimas=datos.crimes.filter(item=>item!==capturas);
 const botones=[...document.querySelectorAll(".jv-grupo [data-grupo]")];
 const pintar=grupo=>{
  botones.forEach(boton=>boton.setAttribute("aria-pressed",String(boton.dataset.grupo===grupo)));
  const etiqueta=grupo==="jovenes"?"jóvenes":"menores";
  const lista=victimas.map(item=>({id:item.id,casos:item.groups[grupo],genero:item.gender[grupo]}))
   .filter(item=>item.casos>0).sort((a,b)=>b.casos-a.casos);
  const total=lista.reduce((suma,item)=>suma+item.casos,0);
  const mujeres=lista.reduce((suma,item)=>suma+(item.genero.FEMENINO||0),0);
  const primero=lista[0];
  document.getElementById("jvCifras").innerHTML=[
   [`Víctimas ${etiqueta}`,fmtData(total),`casos de ${datos.years[0]} a ${datos.years.at(-1)}`,total],
   ["Mujeres",`${Math.round(mujeres/total*100)}%`,`de las víctimas ${etiqueta}`,Math.round(mujeres/total*100),"%"],
   ["Delito más frecuente",nombre(primero.id),`${fmtData(primero.casos)} casos`],
   [`Capturas de ${etiqueta}`,fmtData(capturas?.groups[grupo]||0),"personas capturadas en el periodo",capturas?.groups[grupo]||0]
  ].map(([titulo,valor,nota,contar,sufijo],indice)=>`<li style="--i:${indice}"><span>${titulo}</span><b${contar===undefined?"":` data-contar="${contar}" data-espera="${indice*150}"${sufijo?` data-sufijo="${sufijo}"`:""}`}>${htmlSeguro(valor)}</b><small>${nota}</small></li>`).join("");
  document.getElementById("jvBarrasTitulo").textContent=`Delitos con más víctimas ${etiqueta}`;
  const maximo=lista[0].casos;
  document.getElementById("jvBarras").innerHTML=lista.slice(0,8).map((item,indice)=>{
   const crime=DELITO_POR_ID.get(item.id);
   const enlace=crime?`#delitos/${encodeURIComponent(crime.category.id)}/${encodeURIComponent(crime.id)}`:"";
   return `<li><span class="jv-barra-nombre">${enlace?`<a href="${enlace}">${htmlSeguro(nombre(item.id))}</a>`:htmlSeguro(nombre(item.id))}</span><span class="jv-barra"><i style="width:${(item.casos/maximo*100).toFixed(1)}%;--i:${indice}"></i></span><b data-contar="${item.casos}" data-espera="${indice*90+250}">${fmtData(item.casos)}</b></li>`;
  }).join("");
  const porAnio=datos.years.map(year=>({year,casos:victimas.reduce((suma,item)=>suma+(item.years[grupo][year]||0),0)}));
  const tope=Math.max(...porAnio.map(item=>item.casos));
  const completos=porAnio.filter(item=>!datos.partialYears.includes(item.year));
  const anioMaximo=completos.reduce((mayor,item)=>item.casos>mayor.casos?item:mayor,completos[0]||porAnio[0]).year;
  document.getElementById("jvAnios").innerHTML=porAnio.map((item,indice)=>{
   const parcial=datos.partialYears.includes(item.year);
   return `<div class="${parcial?"parcial":item.year===anioMaximo?"maximo":""}" title="${parcial?"Año incompleto":item.year===anioMaximo?"Año completo con más casos":""}"><b data-contar="${item.casos}" data-espera="${indice*110+500}">${fmtData(item.casos)}</b><span style="--h:${(item.casos/tope).toFixed(3)};--i:${indice}"></span><small>${item.year}${parcial?"*":""}</small></div>`;
  }).join("");
  const sinDato=datos.crimes.reduce((suma,item)=>suma+item.groups.sinDato,0);
  ["jvCifras","jvBarras","jvAnios"].forEach(id=>{
   const caja=document.getElementById(id);
   if(!observadorJovenes){caja.classList.add("jv-vivo");return}
   observadorJovenes.observe(caja);
   if(caja.classList.contains("jv-vivo"))animarJovenes(caja); // al cambiar de grupo se repite la animación
  });
  document.getElementById("jvNota").textContent=`Solo ${datos.crimes.length} de los 34 delitos registran el grupo de edad, y ${fmtData(sinDato)} casos de esos delitos no lo tienen. La Policía no publica qué edades abarca cada grupo, por eso se usan sus nombres tal cual. ${datos.partialYears.length?`* ${datos.partialYears.join(", ")} está incompleto. `:""}Son casos reportados: muchos delitos contra jóvenes nunca se denuncian.`;
 };
 botones.forEach(boton=>boton.addEventListener("click",()=>pintar(boton.dataset.grupo)));
 pintar("jovenes");
}

function iniciarQuizJovenes(){
 const caja=document.getElementById("jvQuizCaja");
 let actual=0,avancePrevio=0,ronda=[];
 const mezclar=lista=>{const copia=[...lista];for(let i=copia.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copia[i],copia[j]]=[copia[j],copia[i]]}return copia};
 const nuevaRonda=()=>{
  let vistas=[];
  try{vistas=JSON.parse(localStorage.getItem("indecol_quiz_vistas")||"[]")}catch(e){}
  let libres=QUIZ_JOVENES.map((_,indice)=>indice).filter(indice=>!vistas.includes(indice));
  let elegidas=mezclar(libres).slice(0,SITUACIONES_POR_RONDA);
  if(elegidas.length<SITUACIONES_POR_RONDA){ // ya vio casi todas: las que faltan primero y se empieza otra vuelta
   const resto=mezclar(QUIZ_JOVENES.map((_,indice)=>indice).filter(indice=>!elegidas.includes(indice)));
   elegidas=[...elegidas,...resto.slice(0,SITUACIONES_POR_RONDA-elegidas.length)];
   vistas=[];
  }
  try{localStorage.setItem("indecol_quiz_vistas",JSON.stringify([...vistas,...elegidas]))}catch(e){}
  // las opciones también cambian de orden en cada ronda
  ronda=elegidas.map(indice=>({...QUIZ_JOVENES[indice],orden:mezclar(QUIZ_JOVENES[indice].opciones.map((_,opcion)=>opcion))}));
  actual=0;avancePrevio=0;
 };
 const progreso=()=>{
  const avance=Math.min(actual,ronda.length)/ronda.length*100;
  const html=`<div class="jv-progreso" role="presentation"><i style="width:${avancePrevio}%"></i></div>`;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const barra=caja.querySelector(".jv-progreso i");if(barra)barra.style.width=`${avance}%`}));
  avancePrevio=avance;
  return html;
 };
 const pintar=()=>{
  if(actual>=ronda.length){
   caja.innerHTML=`${progreso()}<div class="jv-quiz-fin"><b>En resumen</b><ul class="jv-conclusion">
    <li><strong>Si es plata fácil, desconfía.</strong> Prestar tu cuenta, llevar un paquete o guardar un arma te pone en riesgo a ti, aunque la idea sea de otro.</li>
    <li><strong>No cedas a las amenazas.</strong> Pagar o enviar más no detiene una extorsión: guarda las pruebas, bloquea y denuncia.</li>
    <li><strong>Tu vida vale más que tus cosas.</strong> Si te roban, ponte a salvo primero y denuncia después.</li>
    <li><strong>No estás solo.</strong> Si algo te preocupa, habla con alguien de confianza o usa las líneas de ayuda de esta página.</li>
   </ul><button type="button" class="jv-boton" data-reiniciar>Ver otras situaciones</button></div>`;
   return;
  }
  const pregunta=ronda[actual];
  caja.innerHTML=`<p class="jv-quiz-paso">Situación ${actual+1} de ${ronda.length}</p>${progreso()}<p class="jv-quiz-texto">${pregunta.texto}</p><div class="jv-opciones">${pregunta.orden.map(indice=>`<button type="button" data-opcion="${indice}">${pregunta.opciones[indice]}</button>`).join("")}</div><div class="jv-quiz-porque" hidden></div>`;
 };
 caja.addEventListener("click",event=>{
  if(event.target.closest("[data-reiniciar]")){nuevaRonda();pintar();caja.querySelector("button")?.focus();return}
  if(event.target.closest("[data-siguiente]")){actual++;pintar();caja.querySelector("button")?.focus();return}
  const boton=event.target.closest("[data-opcion]");
  if(!boton||boton.disabled)return;
  const pregunta=ronda[actual],elegida=Number(boton.dataset.opcion),bien=elegida===pregunta.correcta;
  caja.querySelectorAll("[data-opcion]").forEach(opcion=>{
   opcion.disabled=true;
   const indice=Number(opcion.dataset.opcion);
   if(indice===pregunta.correcta)opcion.classList.add("bien");
   else if(indice===elegida)opcion.classList.add("mal");
  });
  const porque=caja.querySelector(".jv-quiz-porque");
  porque.innerHTML=`<p><strong>${bien?"¡Bien!":"Mejor no."}</strong> ${pregunta.porque}</p><button type="button" class="jv-boton" data-siguiente>${actual+1<ronda.length?"Siguiente situación →":"Ver la conclusión"}</button>`;
  porque.classList.toggle("es-mal",!bien);
  avancePrevio=(actual+1)/ronda.length*100; // la barra avanza al responder
  caja.querySelector(".jv-progreso i").style.width=`${avancePrevio}%`;
  porque.hidden=false;
  porque.querySelector("[data-siguiente]").focus();
 });
 nuevaRonda();
 pintar();
}

function iniciarRutasJovenes(){
 const pestanas=[...document.querySelectorAll(".jv-rutas [data-ruta]")],panel=document.getElementById("jvRuta");
 const elegir=(pestana,enfocar)=>{
  pestanas.forEach(item=>{
   const activa=item===pestana;
   item.setAttribute("aria-selected",String(activa));
   item.tabIndex=activa?0:-1;
  });
  panel.setAttribute("aria-labelledby",pestana.id);
  const ruta=RUTAS_JOVENES[pestana.dataset.ruta];
  panel.innerHTML=`<ol class="jv-pasos">${ruta.pasos.map(paso=>`<li>${paso}</li>`).join("")}</ol><ul class="canales">${ruta.canales.map(tarjetaCanal).join("")}</ul>`;
  if(enfocar)pestana.focus();
 };
 pestanas.forEach((pestana,indice)=>{
  pestana.addEventListener("click",()=>elegir(pestana));
  pestana.addEventListener("keydown",event=>{
   const paso={ArrowRight:1,ArrowLeft:-1}[event.key];
   if(!paso)return;
   event.preventDefault();
   elegir(pestanas[(indice+paso+pestanas.length)%pestanas.length],true);
  });
 });
 elegir(pestanas[0]);
}
