// Arancel del Profesional del Derecho, Colegio de Abogados de Honduras, La Gaceta 34,403 del 29 de julio de 2017.
// Cada línea: clave | trámite | artículo | regla
//  f:monto fijo   t:tabla progresiva*porcentaje   p:porcentaje del valor   x:veces la renta mensual
//  +monto que se suma   >mínimo   r:recargo por apelación/casación   n:pagos iguales
window.TABLAS={C:[[30000,30],[100000,25],[200000,20],[Infinity,15]],A:[[30000,30],[200000,25],[500000,20],[Infinity,15]],T:[[30000,25],[200000,20],[Infinity,15]]};
window.ARANCEL_FECHA='2017-07-29';
window.ARANCEL={General:`
g1|Consulta verbal, por hora|101|f:500
g2|Consulta escrita|101|f:5000
g3|Estudio de expediente|103|f:2000
g4|Asistencia a una audiencia|113|f:5000
g5|Cobro extrajudicial|105|p:20 >3000
g6|Contrato privado sin valor determinado|108|f:4000
g7|Reconocimiento de sentencia extranjera|111|f:15000`,
Civil:`
c1|Proceso ordinario|38|t:C*100 r:25/30 n:4
c2|Proceso ordinario sin valor económico|38|f:20000 r:25/30 n:4
c3|Proceso abreviado sin oposición|41|t:C*50
c4|Proceso abreviado con oposición|41|t:C*100
c5|Cobro ejecutivo sin oposición|42|t:C*50
c6|Cobro ejecutivo con oposición|42|t:C*100
c7|Proceso monitorio|44|t:C*50
c8|Ejecución de sentencia|40|t:C*50
c9|Medidas cautelares|50|f:15000
c10|Diligencias preparatorias|51|f:15000
c11|Tutela sumaria|44|f:20000
c12|Sucesión o declaratoria de herederos|48|t:C*50
c13|Jurisdicción voluntaria|48|t:C*25 >10000
c14|Desahucio|45|x:3 >6000
c15|Título supletorio, hasta 50 hectáreas|48|p:7
c16|Título supletorio, de 50 a 100 hectáreas|48|p:5
c17|Título supletorio, más de 100 hectáreas|48|p:3
c18|Información posesoria|52|t:C*50
c19|Conciliación con acuerdo|55|p:20
c20|Conciliación sin acuerdo|55|f:15000
c21|Otro proceso civil|53|t:C*50 >10000`,
Penal:`
p1|Procedimiento ordinario completo|85|f:170000
p2|Etapa preparatoria|85|f:50000
p3|Solo audiencia inicial|85|f:20000
p4|Etapa intermedia|85|f:50000
p5|Debate o juicio oral|85|f:70000
p6|Criterio de oportunidad|84|f:10000
p7|Conciliación penal|84|f:10000
p8|Suspensión condicional|84|f:10000
p9|Procedimiento abreviado|84|f:20000
p10|Excarcelación por caución|83|f:10000
p11|Libertad condicional|83|f:15000
p12|Querella por delito contra el honor|82|f:30000
p13|Falta o acción privada hasta sentencia|89|f:30000
p14|Recurso de apelación penal|91|f:40000
p15|Recurso de casación penal|91|f:50000
p16|Recurso de revisión penal|91|f:30000
p17|Extradición|81|f:50000`,
Familia:`
f1|Divorcio por mutuo consentimiento|59|f:15000 r:25/30
f2|Convenio regulador de divorcio|59|f:5000
f3|Divorcio contencioso|60|f:30000 r:25/30
f4|Pensión de alimentos|60|f:30000 r:25/30
f5|Guarda o régimen de comunicación|60|f:30000 r:25/30
f6|Paternidad o filiación|60|f:30000 r:25/30
f7|Patria potestad, tutela o curatela|60|f:30000 r:25/30
f8|Unión o separación de hecho|60|f:30000 r:25/30
f9|Impedimento de salida de menor|60|f:30000 r:25/30
f10|Embargo en familia|60|f:10000
f11|Homologación de acuerdo|59|f:10000
f12|Liquidación del régimen económico|62|f:20000
f13|Violencia doméstica, primera audiencia|70|f:5000
f14|Violencia doméstica hasta sentencia|70|f:10000
f15|Adopción, hondureños domiciliados en Honduras|68|f:30000
f16|Adopción, extranjeros residentes|68|f:50000
f17|Adopción, no residentes|68|f:60000
f18|Otro asunto de familia|73|f:10000`,
Laboral:`
l1|Demanda ordinaria, primera instancia|77|p:30 +2000 n:3
l2|Demanda ordinaria, segunda instancia|77|p:15 +2000
l3|Demanda de única instancia|77|f:5000
l4|Demanda ejecutiva laboral|77|p:25
l5|Casación laboral|77|p:10
l6|Ejecución a favor del trabajador|77|p:10
l7|Ejecución a favor del patrono|77|p:20
l8|Homologación laboral|77|f:10000
l9|Conciliación extrajudicial con acuerdo|75|p:20
l10|Conciliación extrajudicial sin acuerdo|75|f:5000
l11|Consulta laboral verbal|75|f:1000
l12|Consulta laboral escrita|75|f:3000
l13|Contrato individual de trabajo|75|f:3000
l14|Reglamento interno de trabajo|75|f:20000`,
'Contencioso Administrativo':`
a1|Demanda ordinaria|58|t:A*100 r:33/50
a2|Demanda sin valor determinado|58|f:30000 r:33/50
a3|Asunto de personal con salarios caídos|58|p:15 r:33/50
a4|Asunto tributario|58|t:T*100 r:33/50
a5|Diligencias prejudiciales|58|f:15000
a6|Recurso de revisión contencioso|58|f:25000`,
Administrativo:`
d1|Recurso de reposición administrativo|100|f:3000
d2|Recurso de apelación administrativo|100|f:5000
d3|Recurso de revisión administrativo|100|f:5000
d4|Reposición ante municipalidad|100|f:5000
d5|Apelación contra municipalidad|100|f:10000
d6|Otro trámite administrativo|100|f:3000`,
Notarial:`
n1|Registro de compraventa, hipoteca o donación|100|f:5000
n2|Registro de poder o testamento|100|f:5000
n3|Acta de sociedad con fines de lucro|104|f:5000
n4|Acta de entidad sin fines de lucro|104|f:3500`,
Constitucional:`
k1|Amparo ante la Corte Suprema|31-37|f:30000
k2|Amparo ante Corte de Apelaciones|31-37|f:20000
k3|Amparo ante Juzgado de Letras|31-37|f:5000
k4|Habeas corpus|31-37|f:10000
k5|Habeas data|31-37|f:10000
k6|Inconstitucionalidad por acción|30|f:30000
k7|Inconstitucionalidad por excepción|31-37|f:20000
k8|Recurso de revisión constitucional|31-37|f:25000
k9|Otra acción constitucional|31-37|f:15000`};
