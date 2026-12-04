// ===== apartado Dashboard: giro entre el informe de Power BI y el dashboard web =====
// Se carga después de app.js: usa sus datos y funciones.
(function(){
const $=id=>document.getElementById(id);
const carta=$("dflip"),selector=$("dsw");
if(!carta||!selector)return;
const caras={powerbi:$("dashPowerBi"),web:$("dashWeb")};

// ----- giro de la tarjeta -----
let vista="powerbi",turno=0;
const girada=grados=>`perspective(2600px) rotateY(${grados}deg) scale(${grados?.93:1})`;
async function mostrarVista(nueva){
 if(nueva===vista||!caras[nueva])return;
 vista=nueva;
 const mio=++turno,entra=caras[nueva],sentido=nueva==="web"?1:-1;
 selector.dataset.vista=nueva;
 selector.querySelectorAll("button").forEach(boton=>boton.setAttribute("aria-pressed",String(boton.dataset.vista===nueva)));
 ocultarAviso();
 if(nueva==="web"){selector.classList.add("visto");prepararWeb()}
 const cambiar=()=>Object.values(caras).forEach(cara=>cara.hidden=cara!==entra);
 carta.getAnimations().forEach(animacion=>animacion.cancel());
 if(movimientoReducido.matches||!carta.animate){cambiar();return}
 carta.classList.remove("girando");void carta.offsetWidth;carta.classList.add("girando");
 // si se pulsó otra vez a mitad de camino y la cara pedida sigue a la vista, solo vuelve a entrar
 if(entra.hidden){
  const salida=carta.animate([{transform:girada(0),opacity:1},{transform:girada(90*sentido),opacity:.35}],
   {duration:320,easing:"cubic-bezier(.55,0,.85,.4)",fill:"forwards"});
  try{await salida.finished}catch{return}
  if(mio!==turno)return;
  cambiar();
  salida.cancel();
 }
 carta.animate([{transform:girada(-90*sentido),opacity:.35},{transform:girada(0),opacity:1}],
  {duration:520,easing:"cubic-bezier(.16,1,.3,1)"});
 revelarAnalisisVisibles();
}
selector.addEventListener("click",event=>{
 const boton=event.target.closest("button[data-vista]");
 if(boton)mostrarVista(boton.dataset.vista);
});
carta.addEventListener("animationend",event=>{if(event.animationName==="dflip-brillo")carta.classList.remove("girando")});

// ----- datos del dashboard web -----
const filtros={anio:$("dwAnio"),depto:$("dwDepto"),categoria:$("dwCategoria"),delito:$("dwDelito")};
const ultimoAnio=CATALOGO.years.at(-1);
const cacheDeptos=new Map();
const porDepto=crime=>{
 if(!cacheDeptos.has(crime.id))cacheDeptos.set(crime.id,casosPorDepartamento([crime]));
 return cacheDeptos.get(crime.id);
};
const nombreDepto=key=>mapaDepartamentos.departments.find(item=>item.key===key)?.name||key;
const casosAnio=(crime,depto,year)=>depto
 ?porDepto(crime).get(depto)?.get(year)||0
 :casos(crime.years.find(item=>item.year===year));
const sumar=(lista,valor)=>lista.reduce((total,item)=>total+valor(item),0);
const casosDe=(crimes,depto,years)=>sumar(crimes,crime=>sumar(years,year=>casosAnio(crime,depto,year)));

// páginas propias: cada una dice qué filtros no usa y cómo se pinta
const paginas={};
function seleccion(){
 // un filtro que la página no usa no cambia sus cifras, aunque conserve su valor
 const sin=paginas[pagina]?.sin||[],valor=nombre=>sin.includes(nombre)?"":filtros[nombre].value;
 const anio=Number(valor("anio"))||0,depto=valor("depto"),categoria=valor("categoria"),delito=valor("delito");
 const crimes=delito?[DELITO_POR_ID.get(delito)]:categoria?DELITOS_DATA.filter(crime=>crime.category.id===categoria):DELITOS_DATA;
 const years=anio?[anio]:CATALOGO.years;
 return{anio,depto,categoria,delito,crimes,years,
  area:depto?nombreDepto(depto):"Colombia",
  tema:delito?crimes[0].name:categoria?CATEGORIA_POR_ID.get(categoria).name:"todas las categorías",
  periodo:anio?etiquetaAnual(anio):`${CATALOGO.years[0]}–${ultimoAnio}`};
}
// la lista de delitos se limita a la categoría elegida
function opcionesDelito(){
 const categoria=filtros.categoria.value,actual=filtros.delito.value;
 const opcion=crime=>`<option value="${htmlSeguro(crime.id)}">${htmlSeguro(crime.name)}</option>`;
 const grupos=CATEGORIAS.filter(item=>!categoria||item.id===categoria)
  .map(item=>`<optgroup label="${htmlSeguro(item.name)}">${item.crimes.map(crime=>opcion(DELITO_POR_ID.get(crime.id))).join("")}</optgroup>`);
 filtros.delito.innerHTML=`<option value="">Todos los delitos</option>${grupos.join("")}`;
 filtros.delito.value=!categoria||DELITO_POR_ID.get(actual)?.category.id===categoria?actual:"";
}

// Cambio frente al año anterior. Un año incompleto se compara solo con los mismos meses.
function comparacion(anio){
 const actual=anio||ultimoAnio,anterior=actual-1;
 if(!CATALOGO.years.includes(anterior))return null;
 const parcial=anioParcial(actual);
 const meses=`ene–${monthsData[COMPARATIVOS.months-1].toLowerCase()}`;
 return{actual,anterior,
  texto:parcial?`${meses} ${actual} frente a ${meses} ${anterior}`:`${actual} frente a ${anterior}`,
  casos:(crimes,depto,year)=>sumar(crimes,crime=>parcial?casosComparables(crime,depto,year):casosAnio(crime,depto,year))};
}
function cambioDe(par,crimes,depto){
 if(!par)return null;
 return variacion(par.casos(crimes,depto,par.anterior),par.casos(crimes,depto,par.actual));
}
const sentidoDe=valor=>valor>0?"sube":valor<0?"baja":"";
const flecha=valor=>valor===null?"—":`${valor>0?"▲":valor<0?"▼":""} ${textoVariacion(valor)}`.trim();

// ----- aviso al señalar una barra o un departamento -----
const aviso=document.createElement("div");
aviso.className="dw-aviso";aviso.hidden=true;aviso.setAttribute("aria-hidden","true");
document.body.append(aviso);
function ocultarAviso(){aviso.hidden=true}
function mostrarAviso(marca,x,y){
 const[cifra,nombre]=marca.dataset.tip.split("|");
 const fuerte=document.createElement("strong"),texto=document.createElement("span");
 fuerte.textContent=cifra;texto.textContent=nombre||"";
 aviso.replaceChildren(fuerte,texto);aviso.hidden=false;
 const ancho=aviso.offsetWidth,alto=aviso.offsetHeight;
 aviso.style.left=`${Math.max(8,Math.min(x-ancho/2,innerWidth-ancho-8))}px`;
 aviso.style.top=`${y-alto-14<8?y+18:y-alto-14}px`;
}
caras.web.addEventListener("pointermove",event=>{
 const marca=event.target.closest("[data-tip]");
 if(marca)mostrarAviso(marca,event.clientX,event.clientY);else ocultarAviso();
});
caras.web.addEventListener("pointerleave",ocultarAviso);
caras.web.addEventListener("focusin",event=>{
 const marca=event.target.closest("[data-tip]");
 if(!marca)return;
 const caja=marca.getBoundingClientRect();
 mostrarAviso(marca,caja.left+caja.width/2,caja.top);
});
caras.web.addEventListener("focusout",ocultarAviso);
addEventListener("scroll",ocultarAviso,{passive:true,capture:true});
addEventListener("hashchange",ocultarAviso);
document.addEventListener("click",event=>{if(event.target.closest('a[href^="#"]'))ocultarAviso()});
const tip=(cifra,nombre)=>htmlSeguro(`${cifra}|${nombre}`);
// lectura bajo cada gráfico: primero la conclusión, luego la cifra; se reescribe con cada filtro
function lectura(id,texto){
 const grafico=$(id);
 let parrafo=grafico.nextElementSibling;
 if(!parrafo?.classList.contains("dw-lectura")){
  parrafo=document.createElement("p");
  parrafo.className="dw-lectura";
  grafico.after(parrafo);
 }
 parrafo.hidden=!texto;
 parrafo.innerHTML=texto?`<b>Lectura:</b> ${htmlSeguro(texto)}`:"";
}
const mesFinal=year=>MESES_COMPLETOS[(coberturaAnual.get(year)?.monthsAvailable.at(-1)||1)-1];

// ----- piezas -----
function kpi(clave,valor,nota,rotulo){
 const destino=$(`dwV${clave}`);
 if(rotulo)$(`dwR${clave}`).textContent=rotulo;
 if(typeof valor==="number"){destino.dataset.countValue=valor;animarNumero(destino)}
 else{animacionesNumero.delete(destino);destino.textContent=valor}
 $(`dwN${clave}`).textContent=nota;
}
// anillo que muestra qué parte del total representa el delito o el lugar destacado
function anillo(clave,parte,total){
 const arco=$(`dwA${clave}`),porcion=total?parte/total*100:0;
 $(`dwP${clave}`).textContent=total?`${Math.round(porcion)}%`:"—";
 arco.style.strokeDasharray="0 100";
 void arco.getBoundingClientRect();
 arco.style.strokeDasharray=`${porcion} 100`;
}
function municipios(crimes,depto,years){
 const totales=new Map();
 crimes.forEach(crime=>(crime.municipalityData||[]).forEach(item=>{
  if(departmentKey(item.department)!==depto||["","no reportado"].includes(norm(item.name)))return;
  const valor=sumar(item.years.filter(dato=>years.includes(dato.year)),casos);
  totales.set(item.name,(totales.get(item.name)||0)+valor);
 }));
 return[...totales].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
}
function barras(items,total,destacado=""){
 if(!items.length)return'<div class="data-empty">No hay casos en esta selección.</div>';
 const mayor=items[0].value;
 return`<ol class="dw-barras">${items.map((item,i)=>`<li class="${destacado&&item.id!==destacado?"apagada":""}" style="--i:${i}" tabindex="0" data-tip="${tip(`${fmtData(item.value)} casos · ${porcentaje(item.value,total)}`,item.name)}">
  <u aria-hidden="true">${i+1}</u><span>${htmlSeguro(item.name)}</span><b>${fmtData(item.value)}</b><i><em style="width:${Math.max(1,item.value/mayor*100)}%"></em></i></li>`).join("")}</ol>`;
}
// tope "redondo" para el eje, que se pueda partir en cuatro; con muy pocos casos, en enteros
function topeEje(valor){
 if(valor<=40)return Math.ceil(valor/4)*4;
 const base=10**Math.floor(Math.log10(valor));
 return[1,1.2,1.6,2,2.4,3,4,5,6,8,10].map(paso=>Math.round(paso*base)).find(tope=>tope>=valor&&tope%4===0)||Math.ceil(valor/4)*4;
}
function evolucion(sel){
 const puntos=CATALOGO.years.map(year=>({year,value:casosDe(sel.crimes,sel.depto,[year])}));
 const mayor=Math.max(...puntos.map(item=>item.value));
 if(!mayor)return'<div class="data-empty">No hay casos en esta selección.</div>';
 const tope=topeEje(mayor);
 const rotulado=sel.anio||puntos.find(item=>item.value===mayor).year;
 return`<div class="dw-columnas">
  <div class="dw-eje" aria-hidden="true">${[1,.75,.5,.25,0].map(parte=>`<span style="bottom:${parte*100}%">${fmtData(tope*parte)}</span>`).join("")}</div>
  <ol>${puntos.map((item,i)=>{
   const parcial=anioParcial(item.year),clases=[sel.anio&&sel.anio!==item.year?"apagada":"",parcial?"parcial":"",item.year===rotulado?"destacada":""].join(" ").trim();
   return`<li class="${clases}" style="--i:${i}" tabindex="0" data-tip="${tip(`${fmtData(item.value)} casos`,etiquetaAnual(item.year))}" aria-label="${htmlSeguro(`${etiquetaAnual(item.year)}: ${fmtData(item.value)} casos`)}">
    <div><i style="height:${item.value/tope*100}%">${item.year===rotulado||parcial?`<b>${fmtData(item.value)}</b>`:""}</i></div>
    <span>${item.year}${parcial?"<small>parcial</small>":""}</span></li>`;
  }).join("")}</ol>
 </div>`;
}

// ----- género y edad (del país o, con el archivo de cada departamento, del departamento) -----
const perfiles=new Map();
let pidiendoPerfiles=null;
function pedirPerfiles(){
 if(pidiendoPerfiles)return pidiendoPerfiles;
 const conCasos=DELITOS_DATA.filter(crime=>casos(crime)>0);
 pidiendoPerfiles=Promise.allSettled(conCasos.map(crime=>cargarPerfil(crime.id).then(perfil=>perfiles.set(crime.id,perfil))))
  // si alguno falló, se vuelve a intentar con el siguiente cambio de filtro
  .then(()=>{const completos=conCasos.every(crime=>perfiles.has(crime.id));if(!completos)pidiendoPerfiles=null;return completos});
 return pidiendoPerfiles;
}
// Cada delito guarda solo sus valores más frecuentes y omite los datos que casi no varían:
// al juntar varios, sumarlos se quedaría corto. Para todo el país y para cada categoría
// hay un archivo con el conteo exacto.
let pidiendoModalidad=null;
function pedirModalidad(){
 if(window.INDECOL_MODALIDAD)return Promise.resolve(true);
 return pidiendoModalidad||=new Promise(resolve=>{
  const script=document.createElement("script");
  script.src="assets/data/modalidad.js";
  script.onload=()=>resolve(Boolean(window.INDECOL_MODALIDAD));
  script.onerror=()=>{pidiendoModalidad=null;script.remove();resolve(false)};
  document.head.append(script);
 });
}
// un script de datos que se descarga una sola vez; si falla, se reintenta con el siguiente filtro
const cargandoScripts=new Map();
function cargarScript(src,listo){
 if(listo())return Promise.resolve(true);
 if(!cargandoScripts.has(src))cargandoScripts.set(src,new Promise(resolve=>{
  const script=document.createElement("script");
  script.src=src;
  script.onload=()=>resolve(listo());
  script.onerror=()=>{cargandoScripts.delete(src);script.remove();resolve(false)};
  document.head.append(script);
 }));
 return cargandoScripts.get(src);
}
// detalles y casos por mes de cada departamento (un archivo por departamento) y población urbana y rural
const DETALLE_DEPTO=new Set(["zona","dia","genero","edad","sitio","arma","vehiculo","bien","modalidad"]);
const archivoDepto=depto=>depto.replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const pedirModalidadDepto=depto=>depto?cargarScript(`assets/data/modalidad/${archivoDepto(depto)}.js`,()=>Boolean(window.INDECOL_MODALIDAD_DEPTO?.[depto])):Promise.resolve(true);
const pedirPoblacionZona=()=>cargarScript("assets/data/poblacion_zona.js",()=>Boolean(window.INDECOL_POBLACION_ZONA));
const hayDetalle=sel=>Boolean(window.INDECOL_MODALIDAD)&&Boolean(window.INDECOL_POBLACION_ZONA)
 &&(!sel?.depto||Boolean(window.INDECOL_MODALIDAD_DEPTO?.[sel.depto]))
 &&DELITOS_DATA.every(crime=>!casos(crime)||perfiles.has(crime.id));
const pedirDetalle=sel=>Promise.all([pedirPerfiles(),pedirModalidad(),pedirPoblacionZona(),pedirModalidadDepto(sel?.depto)]).then(listos=>listos.every(Boolean));
// casos de la selección para cada valor de un detalle; el día viene completo en cada delito
// casos de un mes en el departamento elegido; null si el archivo del departamento aún no llegó
function casosMesDepto(sel,year,mes){
 const depto=window.INDECOL_MODALIDAD_DEPTO?.[sel.depto];
 if(!depto)return null;
 const fila=depto.months[sel.delito||sel.categoria||""]?.[depto.years.indexOf(year)];
 return fila?fila[mes-1]:0;
}
function valoresDetalle(sel,dimension){
 const valores=new Map();
 if(sel.depto&&DETALLE_DEPTO.has(dimension)){
  const depto=window.INDECOL_MODALIDAD_DEPTO?.[sel.depto];
  const datos=depto?.scopes[sel.delito||sel.categoria||""]?.[dimension];
  datos?.labels.forEach((label,i)=>depto.years.forEach((year,j)=>{
   if(sel.years.includes(year))valores.set(label,(valores.get(label)||0)+datos.values[i][j]);
  }));
  return valores;
 }
 const juntos=sel.crimes.length>1?window.INDECOL_MODALIDAD?.scopes[sel.categoria]?.[dimension]:null;
 const fuentes=juntos?[{years:window.INDECOL_MODALIDAD.years,datos:juntos}]
  :sel.crimes.map(crime=>{const perfil=perfiles.get(crime.id);return{years:perfil?.years,datos:perfil?.dims[dimension]}});
 fuentes.forEach(({years,datos})=>datos?.labels.forEach((label,i)=>years.forEach((year,j)=>{
  if(sel.years.includes(year))valores.set(label,(valores.get(label)||0)+datos.values[i][j]);
 })));
 return valores;
}
const COLORES_PERFIL=["#1F66B0","#B97509","#12906F"];
const ORDEN_ETIQUETAS={genero:["Masculino","Femenino"],edad:["Adultos","Jóvenes","Menores"]};
function dimensionPerfil(sel,dimension,titulo,total){
 const valores=new Map([...ORDEN_ETIQUETAS[dimension].map(label=>[label,0]),...valoresDetalle(sel,dimension)]);
 const conDato=sumar([...valores.values()],valor=>valor);
 if(!total||conDato/total<COBERTURA_MINIMA)
  return`<div class="dw-dim"><h4>${titulo}</h4><div class="data-empty">${conDato?`Solo ${porcentaje(conDato,total)} de los casos traen este dato: no alcanza para mostrar una distribución confiable.`:"No hay un detalle de este dato para esta selección."}</div></div>`;
 const partes=[...valores].map(([label,value],i)=>({label,value,color:COLORES_PERFIL[i]}));
 const mayor=partes.reduce((a,b)=>b.value>a.value?b:a);
 let inicio=0;
 const arcos=partes.filter(item=>item.value).map(item=>{
  const largo=item.value/conDato*100,desde=inicio;inicio+=largo;
  return`<circle cx="60" cy="60" r="46" pathLength="100" tabindex="0" style="stroke:${item.color};--largo:${Math.max(.6,largo-1.2)};--desde:${-desde}" data-tip="${tip(`${fmtData(item.value)} casos · ${porcentaje(item.value,conDato)}`,item.label)}" aria-label="${htmlSeguro(`${item.label}: ${porcentaje(item.value,conDato)}`)}"/>`;
 }).join("");
 return`<div class="dw-dim"><h4>${titulo}</h4>
  <div class="dw-rosca"><svg viewBox="0 0 120 120">${arcos}</svg><span><b>${Math.round(mayor.value/conDato*100)}%</b>${mayor.label}</span></div>
  <ul class="dw-leyenda">${partes.map(item=>`<li><i style="background:${item.color}"></i>${item.label}<b>${porcentaje(item.value,conDato)}</b></li>`).join("")}</ul>
 </div>`;
}
function perfilTablero(sel){
 const titulo=$("dwTPerfil"),sub=$("dwSPerfil"),destino=$("dwPerfil");
 titulo.textContent="Género y grupo de edad";
 sub.textContent=`${sel.area} · ${sel.periodo}. Sobre los casos que traen el dato.`;
 if(!hayDetalle(sel)){
  destino.innerHTML='<div class="data-empty">Cargando el detalle…</div>';
  pedirDetalle(sel).then(completos=>{
   if(completos)perfilTablero(seleccion());
   else destino.innerHTML='<div class="data-empty">No se pudo cargar el detalle. Revisa tu conexión y cambia un filtro para reintentar.</div>';
  });
  return;
 }
 const total=casosDe(sel.crimes,sel.depto,sel.years);
 destino.innerHTML=dimensionPerfil(sel,"genero","Género",total)+dimensionPerfil(sel,"edad","Grupo de edad",total)
  +'<div class="dw-aclara">En capturas es la persona capturada; en los demás delitos la base no precisa su papel.</div>';
 const mayorDe=dimension=>{
  const valores=[...valoresDetalle(sel,dimension)].filter(([label])=>ORDEN_ETIQUETAS[dimension].includes(label));
  const conDato=sumar(valores,([,valor])=>valor);
  if(!conDato||conDato/total<COBERTURA_MINIMA)return null;
  const[label,valor]=valores.reduce((a,b)=>b[1]>a[1]?b:a);
  return`${label.toLowerCase()} (${porcentaje(valor,conDato)})`;
 };
 const genero=mayorDe("genero"),edad=mayorDe("edad");
 lectura("dwPerfil",genero||edad?`Entre los casos con el dato, predomina${genero?` el género ${genero}`:""}${genero&&edad?" y":""}${edad?` el grupo de ${edad}`:""}.`:"");
}

// ----- mapa y tabla -----
// centro del polígono más grande de cada departamento; sirve aunque el mapa aún esté oculto
function centroDe(trazo){
 const poligonos=trazo.split(/(?=M)/i).map(parte=>(parte.match(/-?\d+(\.\d+)?/g)||[]).map(Number));
 const puntos=poligonos.reduce((a,b)=>b.length>a.length?b:a,[]);
 const xs=puntos.filter((_,i)=>i%2===0),ys=puntos.filter((_,i)=>i%2===1);
 return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
}
const centros=new Map(mapaDepartamentos.departments.map(item=>[item.key,centroDe(item.path)]));
function crearMapa(){
 const caja=htmlSeguro(mapaDepartamentos.viewBox);
 $("dwMapa").innerHTML=`<svg viewBox="${caja}" role="group" aria-label="Mapa de departamentos para filtrar el dashboard"><g>${mapaDepartamentos.departments.map(item=>
  `<path class="dw-dep" data-dw-dep="${htmlSeguro(item.key)}" d="${item.path}" tabindex="0" role="button"></path>`).join("")}</g>
  <g class="dw-marca" id="dwMarca" aria-hidden="true"><circle class="onda" r="10"/><circle r="6"/><path d="M0 0L46 -34H62"/><text x="68" y="-29"></text></g></svg>`;
 $("dwSilueta").innerHTML=`<svg viewBox="${caja}">${mapaDepartamentos.departments.map(item=>`<path data-silueta="${htmlSeguro(item.key)}" d="${item.path}"/>`).join("")}</svg>`;
}
// de azul apagado (pocos casos) a dorado claro (muchos), para leerse sobre el fondo oscuro
function colorMapa(total,mayor){
 const parte=Math.sqrt(total/mayor),tramos=[[38,66,93],[151,117,76],[250,208,134]];
 const i=parte<.5?0:1,t=parte*2-i,desde=tramos[i],hasta=tramos[i+1];
 return`rgb(${desde.map((canal,k)=>Math.round(canal+(hasta[k]-canal)*t)).join(", ")})`;
}
function marcar(fila){
 const marca=$("dwMarca"),[x,y]=centros.get(fila.key);
 marca.style.display=fila.total?"":"none";
 marca.setAttribute("transform",`translate(${x} ${y})`);
 // la etiqueta va al lado donde cabe; si no cabe en ninguno, centrada encima o debajo
 const[,,ancho]=mapaDepartamentos.viewBox.split(/\s+/).map(Number),texto=marca.querySelector("text");
 const largo=fila.name.length*(matchMedia("(max-width:560px)").matches?28:19)*.62;
 const cabeDerecha=x+68+largo<=ancho,cabeIzquierda=x-68-largo>=0;
 const dy=y<110?-1:1;
 let linea,posX,posY,ancla;
 if(cabeDerecha||cabeIzquierda){
  const dx=!cabeDerecha||(cabeIzquierda&&x>ancho*.62)?-1:1;
  linea=`M0 0L${46*dx} ${-34*dy}H${62*dx}`;posX=68*dx;posY=-34*dy+5;ancla=dx<0?"end":"start";
 }else{
  linea=`M0 0V${-42*dy}`;posX=Math.min(Math.max(x,largo/2),ancho-largo/2)-x;posY=dy>0?-52:70;ancla="middle";
 }
 marca.querySelector("path").setAttribute("d",linea);
 texto.setAttribute("x",posX);texto.setAttribute("y",posY);texto.setAttribute("text-anchor",ancla);
 texto.textContent=fila.name;
}
function territorio(sel){
 const range={startYear:sel.years[0],endYear:sel.years.at(-1)},par=comparacion(sel.anio);
 const filas=mapaDepartamentos.departments.map(item=>{
  const anios=new Map(sel.years.map(year=>[year,casosDe(sel.crimes,item.key,[year])]));
  return{key:item.key,name:item.name,total:sumar([...anios.values()],valor=>valor),
   tasa:tasaAnual(year=>anios.get(year)||0,POBLACION.departments[item.key],range),
   cambio:cambioDe(par,sel.crimes,item.key)};
 }).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,"es"));
 const porClave=new Map(filas.map(fila=>[fila.key,fila])),mayor=Math.max(1,filas[0].total);
 caras.web.querySelectorAll("[data-dw-dep]").forEach(path=>{
  const fila=porClave.get(path.dataset.dwDep),texto=`${fmtData(fila.total)} casos`;
  path.style.fill=colorMapa(fila.total,mayor);
  path.dataset.tip=`${texto}|${fila.name}`;
  path.setAttribute("aria-label",`${fila.name}: ${texto}`);
  path.setAttribute("aria-pressed",String(fila.key===sel.depto));
 });
 // el elegido se dibuja al final para que su borde no quede tapado
 const elegido=sel.depto&&caras.web.querySelector(`[data-dw-dep="${sel.depto}"]`);
 if(elegido&&elegido!==elegido.parentNode.lastElementChild&&elegido!==document.activeElement)elegido.parentNode.append(elegido);
 marcar(porClave.get(sel.depto)||filas[0]);
 caras.web.querySelectorAll("[data-silueta]").forEach(path=>path.classList.toggle("elegida",path.dataset.silueta===sel.depto));
 const hayTasa=aniosParaTasa(range).length>0;
 $("dwSTabla").textContent=`${sel.periodo}. ${hayTasa?`Tasa: casos al año por cada 100.000 habitantes (${textoAniosTasa(range)}).`:"La tasa necesita un año completo."}${par?` Cambio: ${par.texto}.`:" No hay año anterior para comparar."}`;
 const caja=$("dwTabla"),desplazado=caja.scrollTop;
 caja.innerHTML=`<table><thead><tr><th scope="col">Departamento</th><th scope="col">Casos</th><th scope="col">Tasa</th><th scope="col">Cambio</th></tr></thead>
  <tbody>${filas.map((fila,i)=>`<tr class="${[fila.key===sel.depto?"elegida":"",i<3&&fila.total?"podio":""].join(" ").trim()}"><th scope="row"><button type="button" data-dw-dep-fila="${htmlSeguro(fila.key)}" aria-pressed="${fila.key===sel.depto}"><u aria-hidden="true">${i+1}</u>${htmlSeguro(fila.name)}</button></th><td class="con-barra" style="--parte:${(fila.total/mayor*100).toFixed(1)}%">${fmtData(fila.total)}</td><td>${fmtTasa(fila.tasa)}</td><td><span class="dw-giro ${sentidoDe(fila.cambio)}">${flecha(fila.cambio)}</span></td></tr>`).join("")}</tbody></table>`;
 caja.scrollTop=desplazado;
 const marcada=caja.querySelector("tr.elegida");
 if(marcada){
  const arriba=marcada.offsetTop-caja.querySelector("thead").offsetHeight;
  if(arriba<caja.scrollTop||marcada.offsetTop+marcada.offsetHeight>caja.scrollTop+caja.clientHeight)caja.scrollTop=arriba;
 }
 const totalPais=sumar(filas,fila=>fila.total),conTasa=filas.filter(fila=>fila.tasa!==null&&fila.total).sort((a,b)=>b.tasa-a.tasa);
 const elegida=porClave.get(sel.depto);
 lectura("dwTabla",!totalPais?"":elegida
  ?`${elegida.name} ocupa el puesto ${filas.indexOf(elegida)+1} de ${filas.length} con ${porcentaje(elegida.total,totalPais)} de los casos del país.${elegida.tasa!==null?` Su tasa es ${fmtTasa(elegida.tasa)} casos al año por cada 100.000 habitantes.`:""}`
  :!(conTasa[0]&&hayTasa)?`${filas[0].name} tiene más casos: ${porcentaje(filas[0].total,totalPais)} del país.`
  :conTasa[0].key===filas[0].key?`${filas[0].name} tiene más casos (${porcentaje(filas[0].total,totalPais)} del país) y también la tasa más alta: ${fmtTasa(conTasa[0].tasa)} casos al año por cada 100.000 habitantes.`
  :`${filas[0].name} tiene más casos (${porcentaje(filas[0].total,totalPais)} del país), pero por habitante la tasa más alta es la de ${conTasa[0].name}: ${fmtTasa(conTasa[0].tasa)} casos al año por cada 100.000.`);
 return filas;
}

// ----- pintar la página abierta con los filtros actuales -----
function pintar(){
 ocultarAviso();
 const sin=paginas[pagina]?.sin||[];
 Object.entries(filtros).forEach(([nombre,control])=>control.disabled=sin.includes(nombre));
 const sel=seleccion();
 $("dwAlcance").textContent=`Mostrando ${sel.area} · ${sel.periodo} · ${sel.tema}.`;
 if(pagina==="tablero")pintarTablero(sel);
 else paginas[pagina]?.pintar(sel);
}
function pintarTablero(sel){
 const total=casosDe(sel.crimes,sel.depto,sel.years),categoria=sel.tema;
 const delitos=sel.crimes.map(crime=>({name:crime.name,value:casosDe([crime],sel.depto,sel.years)}))
  .filter(item=>item.value).sort((a,b)=>b.value-a.value);
 const filas=territorio(sel);
 kpi("Casos",total,`${sel.area} · ${sel.periodo}`);
 const par=comparacion(sel.anio),cambio=cambioDe(par,sel.crimes,sel.depto);
 kpi("Cambio",flecha(cambio),!par?"No hay año anterior en la base":cambio===null?`Sin casos en ${par.anterior} para comparar`:par.texto);
 $("dwCambio").className=`dw-cambio ${sentidoDe(cambio)}`;
 const destacar=(clave,item,rotulo)=>{
  const hay=Boolean(item?.value);
  kpi(clave,hay?item.name:"Sin casos",hay?`${fmtData(item.value)} casos`:"",rotulo);
  anillo(clave,hay?item.value:0,total);
 };
 destacar("Delito",delitos[0]);
 if(sel.depto)destacar("Lugar",municipios(sel.crimes,sel.depto,sel.years)[0],"Municipio con más casos");
 else destacar("Lugar",{name:filas[0].name,value:filas[0].total},"Departamento con más casos");
 $("dwSEvolucion").textContent=`${sel.area} · ${categoria}.${sel.anio?` ${sel.anio} resaltado.`:""} ${ultimoAnio} está incompleto.`;
 $("dwEvolucion").innerHTML=evolucion(sel);
 const anuales=CATALOGO.years.map(year=>({year,value:casosDe(sel.crimes,sel.depto,[year])}));
 const completos=anuales.filter(item=>!anioParcial(item.year)&&item.value);
 if(sel.anio){
  const item=anuales.find(dato=>dato.year===sel.anio);
  lectura("dwEvolucion",item.value?`${anioParcial(sel.anio)?`${sel.anio} suma ${fmtData(item.value)} casos con datos hasta ${mesFinal(sel.anio)}`:`${sel.anio} tuvo ${fmtData(item.value)} casos`} en ${sel.area}.${cambio!==null&&par?` Frente al año anterior ${cambio>=0?"sube":"baja"} ${textoVariacion(cambio).replace(/^[+−]/,"")} (${par.texto}).`:""}`:"");
 }else if(completos.length){
  const pico=completos.reduce((a,b)=>b.value>a.value?b:a),primero=completos[0],ultimo=completos.at(-1);
  const giro=variacion(primero.value,ultimo.value),parcial=anuales.find(item=>anioParcial(item.year));
  lectura("dwEvolucion",`${pico.year} fue el año completo con más casos (${fmtData(pico.value)}).${completos.length>1&&giro!==null?` De ${primero.year} a ${ultimo.year} los casos ${giro>=0?"subieron":"bajaron"} ${textoVariacion(giro).replace(/^[+−]/,"")}.`:""}${parcial?.value?` ${parcial.year} va en ${fmtData(parcial.value)} con datos hasta ${mesFinal(parcial.year)}.`:""}`);
 }else lectura("dwEvolucion","");
 $("dwSDelitos").textContent=`${sel.area} · ${sel.periodo}${delitos.length>8?` · 8 de ${delitos.length}`:""}.`;
 $("dwDelitos").innerHTML=barras(delitos.slice(0,8),total);
 if(!delitos.length)lectura("dwDelitos","");
 else if(delitos.length===1)lectura("dwDelitos",`${delitos[0].name} suma ${fmtData(delitos[0].value)} casos en ${sel.area}, ${sel.periodo}.`);
 else lectura("dwDelitos",`${delitos[0].name} es el delito con más casos: ${porcentaje(delitos[0].value,total)} del total.${delitos.length>3?` Los tres primeros reúnen ${porcentaje(sumar(delitos.slice(0,3),item=>item.value),total)}.`:""}`);
 perfilTablero(sel);
}

let preparado=false;
function prepararWeb(){
 if(!preparado){
  preparado=true;
  filtros.anio.innerHTML=`<option value="">Todos los años</option>${CATALOGO.years.map(year=>`<option value="${year}">${etiquetaAnual(year)}</option>`).join("")}`;
  filtros.depto.innerHTML=`<option value="">Todo el país</option>${departmentOptionMarkup}`;
  filtros.categoria.innerHTML=`<option value="">Todas las categorías</option>${CATEGORIAS.map(category=>`<option value="${htmlSeguro(category.id)}">${htmlSeguro(category.name)}</option>`).join("")}`;
  crearMapa();
  crearPortada();
  opcionesDelito();
  filtros.categoria.addEventListener("change",opcionesDelito);
  Object.values(filtros).forEach(control=>control.addEventListener("change",pintar));
  $("dwReset").addEventListener("click",()=>{Object.values(filtros).forEach(control=>control.value="");opcionesDelito();pintar();$("dwTabla").scrollTop=0});
 }
 // cada vez que la tarjeta gira hacia este lado se vuelven a animar las cifras y las barras
 mostrarPagina();
}
// dibuja la página abierta y repite su entrada
function mostrarPagina(){
 if(pagina==="inicio")caras.web.querySelectorAll("#dwPortadaCifras [data-count-value]").forEach(animarNumero);
 else pintar();
 caras.web.classList.remove("entrando");void caras.web.offsetWidth;caras.web.classList.add("entrando");
 clearTimeout(finEntrada);
 finEntrada=setTimeout(()=>caras.web.classList.remove("entrando"),2200);
}
let finEntrada=0;

// ----- pestañas de las páginas del dashboard -----
let pagina="inicio";
const pestanas=[...$("dwPaginas").querySelectorAll("button")];
function irPagina(nueva){
 const cambia=nueva!==pagina;
 pagina=nueva;
 ocultarAviso();
 $("dwFiltros").hidden=pagina==="inicio";
 pestanas.forEach(boton=>{
  const activa=boton.dataset.pagina===pagina;
  boton.setAttribute("aria-selected",String(activa));
  boton.tabIndex=activa?0:-1;
  $(boton.getAttribute("aria-controls")).hidden=!activa;
 });
 if(cambia)mostrarPagina();
 pestanas.find(boton=>boton.dataset.pagina===pagina).scrollIntoView({block:"nearest",inline:"nearest"});
 if(document.fullscreenElement===caras.web)caras.web.scrollTop=0;
 else if(caras.web.getBoundingClientRect().top<0)caras.web.scrollIntoView({block:"start",behavior:"smooth"});
}
$("dwPaginas").addEventListener("click",event=>{
 const boton=event.target.closest("button[data-pagina]");
 if(boton)irPagina(boton.dataset.pagina);
});
$("dwPaginas").addEventListener("keydown",event=>{
 const paso={ArrowLeft:-1,ArrowRight:1}[event.key];
 if(!paso)return;
 event.preventDefault();
 const actual=pestanas.findIndex(boton=>boton.dataset.pagina===pagina);
 const siguiente=pestanas[(actual+paso+pestanas.length)%pestanas.length];
 irPagina(siguiente.dataset.pagina);siguiente.focus();
});

// la portada se arma una sola vez con las cifras de toda la base
function crearPortada(){
 const cifras=[[CATALOGO.totalCases,"Casos reportados"],[CATALOGO.crimeCount,"Delitos"],
  [mapaDepartamentos.departments.length,"Departamentos"],[zonaMunicipios.size,"Municipios"]];
 $("dwPortadaCifras").innerHTML=cifras.map(([valor,rotulo])=>`<li><strong data-count-value="${valor}">${fmtData(valor)}</strong><span>${rotulo}</span></li>`).join("");
 $("dwPortadaCategorias").innerHTML=[...CATEGORIAS].sort((a,b)=>casos(b)-casos(a)).map(category=>
  `<button type="button" data-portada-categoria="${htmlSeguro(category.id)}">${iconoCategoria(category.id)}<span>${htmlSeguro(category.name)}</span><b>${fmtData(casos(category))}</b></button>`).join("");
 const totales=new Map(mapaDepartamentos.departments.map(item=>[item.key,casosDe(DELITOS_DATA,item.key,CATALOGO.years)]));
 const mayor=Math.max(1,...totales.values());
 $("dwPortadaMapa").innerHTML=`<svg viewBox="${htmlSeguro(mapaDepartamentos.viewBox)}" role="group" aria-label="Mapa de Colombia por departamentos">${mapaDepartamentos.departments.map((item,i)=>{
  const total=totales.get(item.key),texto=`${fmtData(total)} casos`;
  return`<path d="${item.path}" style="fill:${colorMapa(total,mayor)};--i:${i}" tabindex="0" role="button" data-portada-dep="${htmlSeguro(item.key)}" data-tip="${tip(texto,item.name)}" aria-label="${htmlSeguro(`${item.name}: ${texto}`)}"/>`;
 }).join("")}</svg>`;
 const cierre=CATALOGO.yearCoverage.at(-1);
 $("dwPortadaPie").textContent=`Fuente: SIEDCO, Policía Nacional · ${CATALOGO.years[0]}–${ultimoAnio}${cierre.complete?"":` (${ultimoAnio} llega hasta ${MESES_COMPLETOS[cierre.monthsAvailable.at(-1)-1]}, mes incompleto)`}. Los casos incluyen resultados operativos de la Policía.`;
}
// los accesos de la portada abren el tablero ya filtrado, o el informe de Power BI
function abrirDesdePortada(destino){
 const boton=destino.closest("[data-ir],[data-portada-categoria],[data-portada-dep]");
 if(!boton)return false;
 const{ir,portadaCategoria,portadaDep}=boton.dataset;
 if(ir==="powerbi"){
  if(document.fullscreenElement)document.exitFullscreen();
  mostrarVista("powerbi");
  selector.scrollIntoView({block:"center",behavior:"smooth"});
  return true;
 }
 if(!ir){
  Object.values(filtros).forEach(control=>control.value="");
  if(portadaCategoria)filtros.categoria.value=portadaCategoria;
  else filtros.depto.value=portadaDep;
  opcionesDelito();
 }
 irPagina("tablero");
 $("dwPagTablero").focus({preventScroll:true});
 return true;
}

// ----- presentar el dashboard a pantalla completa -----
const presentar=$("dwPantalla");
if(document.fullscreenEnabled){
 presentar.hidden=false;
 presentar.addEventListener("click",()=>{
  if(document.fullscreenElement)document.exitFullscreen();
  else caras.web.requestFullscreen().catch(()=>{});
 });
 document.addEventListener("fullscreenchange",()=>{
  const activa=document.fullscreenElement===caras.web;
  presentar.querySelector("span").textContent=activa?"Salir de pantalla completa":"Pantalla completa";
  ocultarAviso();
  // a pantalla completa solo se ve lo que está dentro del dashboard
  (activa?caras.web:document.body).append(aviso);
 });
 addEventListener("hashchange",()=>{if(document.fullscreenElement===caras.web)document.exitFullscreen()});
}
// la luz de cada tarjeta sigue al puntero
caras.web.addEventListener("pointermove",event=>{
 const tarjeta=event.target.closest(".dw-caja,.dw-destacado,.dw-heroe,.dw-inicio");
 if(!tarjeta)return;
 const caja=tarjeta.getBoundingClientRect();
 tarjeta.style.setProperty("--mx",`${event.clientX-caja.left}px`);
 tarjeta.style.setProperty("--my",`${event.clientY-caja.top}px`);
},{passive:true});

// elegir un departamento desde el mapa o la tabla
function alternarDepto(key){
 filtros.depto.value=filtros.depto.value===key?"":key;
 pintar();
}
caras.web.addEventListener("click",event=>{
 if(abrirDesdePortada(event.target))return;
 // accesos dentro de las páginas: elegir un delito sugerido o un año de la gráfica
 const atajo=event.target.closest("[data-dw-delito],[data-dw-anio]");
 if(atajo){
  const{dwDelito,dwAnio}=atajo.dataset;
  if(dwDelito){filtros.categoria.value="";opcionesDelito();filtros.delito.value=dwDelito}
  else filtros.anio.value=dwAnio;
  pintar();
  (dwDelito?filtros.delito:filtros.anio).focus({preventScroll:true});
  return;
 }
 const path=event.target.closest("[data-dw-dep]");
 if(path){alternarDepto(path.dataset.dwDep);return}
 const boton=event.target.closest("[data-dw-dep-fila]");
 if(!boton)return;
 const key=boton.dataset.dwDepFila;
 alternarDepto(key);
 // la tabla se redibuja: el foco vuelve al mismo departamento
 caras.web.querySelector(`[role="tabpanel"]:not([hidden]) [data-dw-dep-fila="${key}"]`)?.focus({preventScroll:true});
});
caras.web.addEventListener("keydown",event=>{
 const path=event.target.closest("[data-dw-dep],[data-portada-dep],[data-dw-anio]");
 if(!path||!["Enter"," "].includes(event.key))return;
 event.preventDefault();
 if(path.dataset.dwAnio)path.dispatchEvent(new MouseEvent("click",{bubbles:true}));
 else if(!abrirDesdePortada(path))alternarDepto(path.dataset.dwDep);
});

// lo que usan las demás páginas (js/dashboard-paginas.js)
window.INDECOL_DASH={lectura,paginas,$,tip,casosDe,casosAnio,comparacion,sumar,topeEje,flecha,sentidoDe,ultimoAnio,hayDetalle,pedirDetalle,valoresDetalle,casosMesDepto,perfiles,pintar};
})();
