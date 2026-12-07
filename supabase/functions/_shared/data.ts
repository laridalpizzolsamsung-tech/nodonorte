// @ts-nocheck



const P=[
['Sun','Sol','☉','#ffd86b','identidade, vitalidade e brilho pessoal'],
['Moon','Lua','☽','#c9d3dc','emoções, acolhimento e sensação de lar'],
['Mercury','Mercúrio','☿','#8fd18a','comunicação, estudos e negócios'],
['Venus','Vênus','♀','#f28cb1','amor, beleza, prazer e dinheiro'],
['Mars','Marte','♂','#e5533d','energia, coragem, ação e conflito'],
['Jupiter','Júpiter','♃','#c08bff','sorte, expansão, fé e prosperidade'],
['Saturn','Saturno','♄','#b9926a','disciplina, responsabilidade e testes'],
['Uranus','Urano','♅','#3fc1d9','mudança, liberdade e surpresas'],
['Neptune','Netuno','♆','#5b84ff','espiritualidade, arte, sonhos e ilusões'],
['Pluto','Plutão','♇','#9a9a9a','transformação profunda e poder'],
['Node','Nodo Norte','☊','#e9b44c','propósito de vida e caminho de evolução']
].map(([k,n,g,c,t])=>({k,n,g,c,t}));
const LT={MC:'linha do Meio do Céu (MC)',IC:'linha do Fundo do Céu (IC)',ASC:'linha do Ascendente (ASC)',DSC:'linha do Descendente (DSC)'};
const LX={
Sun:{MC:'Lugar de reconhecimento: você tende a se destacar, liderar e ser visto pelo seu trabalho.',IC:'Lugar para fincar raízes e se reconectar consigo; ótimo para construir um lar que reflita quem você é.',ASC:'Você se sente mais vivo, confiante e autêntico aqui; a presença pessoal fica magnética.',DSC:'Atrai parcerias marcantes e pessoas que iluminam sua vida; relações ganham centralidade.'},
Moon:{MC:'Sua carreira pode ganhar um lado de cuidado e conexão com o público; fama ligada ao afeto.',IC:'Uma das melhores linhas para se sentir em casa: acolhimento, família e segurança emocional.',ASC:'Você fica mais sensível e intuitivo; as emoções vêm à tona com força.',DSC:'Relações afetivas e protetoras; tendência a buscar (ou oferecer) cuidado no outro.'},
Mercury:{MC:'Favorece carreiras de comunicação, escrita, ensino, tecnologia e comércio.',IC:'Bom para estudar, escrever e trabalhar de casa; mente agitada no ambiente doméstico.',ASC:'Mente ágil, curiosidade e facilidade para se expressar e fazer contatos.',DSC:'Atrai parcerias intelectuais, sócios e conversas que abrem portas.'},
Venus:{MC:'Sucesso ligado a beleza, arte, moda e relações; você é visto com simpatia e charme.',IC:'Lar harmonioso e prazeroso; ótimo para viver bem e cultivar afetos em família.',ASC:'Você fica mais atraente e sociável; ótima linha para autoestima e romance.',DSC:'Uma das linhas clássicas do amor: facilita encontros, romances e casamento.'},
Mars:{MC:'Ambição e energia para conquistar na carreira; também mais competição e pressão.',IC:'Muita energia em casa: reformas, iniciativa, mas também possíveis atritos familiares.',ASC:'Coragem, força física e iniciativa; cuidado com a impulsividade e a pressa.',DSC:'Relações intensas e apaixonadas, que podem oscilar entre atração e conflito.'},
Jupiter:{MC:'Expansão profissional, oportunidades, prestígio e crescimento financeiro pela carreira.',IC:'Lar abundante e generoso; bom para comprar imóvel e formar família.',ASC:'Otimismo, sorte e confiança; as portas parecem se abrir com mais facilidade.',DSC:'Parcerias benéficas, sócios e cônjuges generosos; sorte por meio dos outros.'},
Saturn:{MC:'Carreira sólida, mas conquistada com esforço; responsabilidade e autoridade crescem com o tempo.',IC:'Lar com deveres e peso emocional; bom para construir algo duradouro, mas pode trazer solidão.',ASC:'Mais seriedade, cansaço ou autocobrança; ótimo para foco e maturidade, menos para leveza.',DSC:'Relações sérias e comprometidas, às vezes frias ou com pessoas mais velhas; testes de lealdade.'},
Uranus:{MC:'Carreira inovadora e independente, com mudanças súbitas de rumo.',IC:'Lar instável ou fora do comum; mudanças frequentes de casa.',ASC:'Liberdade, originalidade e reviravoltas; você se reinventa aqui.',DSC:'Relações inesperadas e livres, que começam e terminam de repente.'},
Neptune:{MC:'Inspiração para arte, música, espiritualidade e causas; cuidado com ilusões na carreira.',IC:'Lar espiritual e inspirador, perto da água; atenção a confusões familiares.',ASC:'Sensibilidade, intuição e imaginação ampliadas; limites pessoais ficam mais fracos.',DSC:'Romances idealizados e almas gêmeas, mas risco de se iludir com o outro.'},
Pluto:{MC:'Poder e influência; transformações profundas na carreira e na posição social.',IC:'Mexe com raízes e questões familiares profundas; lugar de cura intensa.',ASC:'Transformação pessoal radical; intensidade e magnetismo.',DSC:'Relações intensas, transformadoras e às vezes possessivas.'},
Node:{MC:'Seu propósito se expressa na vida pública: aqui a carreira parece alinhada ao destino.',IC:'Encontros com raízes e família que fazem parte da sua jornada de evolução.',ASC:'Lugar de crescimento pessoal: você se sente no caminho certo, ainda que desafiado.',DSC:'Pessoas e relações de destino; encontros que mudam sua trajetória.'}};
const SG=['Áries','Touro','Gêmeos','Câncer','Leão','Virgem','Libra','Escorpião','Sagitário','Capricórnio','Aquário','Peixes'];

const HS=['identidade e aparência','dinheiro e valores','comunicação e irmãos','lar e família','criatividade, romance e filhos','rotina, trabalho e saúde','parcerias e casamento','intimidade e transformações','viagens, estudos e fé','carreira e reputação','amigos e projetos','espiritualidade e o inconsciente'];
const AS=[[0,'conjunção','une e intensifica',8],[60,'sextil','facilita com oportunidades',5],[90,'quadratura','cria tensão que pede ação',7],[120,'trígono','flui com naturalidade',7],[180,'oposição','pede equilíbrio entre polos',8]];



export {P,LT,LX,SG,HS,AS};

// Lado luz, lado sombra e como ativar a luz de cada planeta.
export const AREA={MC:'na carreira e na imagem pública',IC:'no lar, na família e na vida emocional',ASC:'na sua identidade, no corpo e na forma de se apresentar',DSC:'nas relações e parcerias'};
export const LS={
Sun:{luz:'Confiança, brilho próprio, liderança e alegria de ser quem você é.',sombra:'Orgulho, necessidade de aplauso, cansaço por querer controlar tudo ou se apagar quando não é reconhecida.',ativar:['Assuma um projeto que tenha a sua cara e mostre ao mundo.','Comece o dia com algo que te dê energia: sol, movimento ou um ritual simples.','Celebre suas conquistas sem esperar a validação dos outros.']},
Moon:{luz:'Acolhimento, intuição, sensação de pertencimento e cuidado.',sombra:'Oscilação de humor, apego, carência e dificuldade de se separar do passado.',ativar:['Crie uma rotina de casa que te acalme (cheiros, plantas, comida feita por você).','Anote o que sente antes de reagir: um diário emocional ajuda a não se perder nas ondas.','Cultive vínculos de confiança e peça colo quando precisar.']},
Mercury:{luz:'Mente rápida, boas conversas, aprendizado, negócios e conexões.',sombra:'Ansiedade, dispersão, excesso de pensamentos e mal-entendidos.',ativar:['Estude algo novo ou faça um curso no lugar.','Escreva: listas, ideias e planos tiram a ansiedade da cabeça.','Antes de discussões importantes, confirme o que entendeu do outro.']},
Venus:{luz:'Amor, beleza, prazer, harmonia, charme e facilidade com dinheiro.',sombra:'Acomodação, excesso de gastos, carência afetiva e relações por aparência.',ativar:['Invista em experiências bonitas: arte, música, natureza, bons encontros.','Defina um limite de gastos e use o prazer de forma consciente.','Escolha pessoas pelo que sentem com você, não só pelo encanto.']},
Mars:{luz:'Coragem, iniciativa, força, garra e energia para conquistar.',sombra:'Impulsividade, irritação, competição e conflitos desnecessários.',ativar:['Canalize a energia no corpo: esporte, dança, caminhada forte.','Transforme a raiva em ação: um objetivo claro com prazo.','Respire e espere alguns minutos antes de responder a uma provocação.']},
Jupiter:{luz:'Sorte, expansão, otimismo, fé e portas que se abrem.',sombra:'Exagero, promessas demais, gastos e confiança cega.',ativar:['Diga sim a oportunidades, mas com um plano realista.','Compartilhe o que sabe: ensinar e ajudar multiplica a sorte.','Agradeça diariamente o que já está crescendo.']},
Saturn:{luz:'Maturidade, disciplina, estrutura sólida e conquistas duradouras.',sombra:'Peso, solidão, autocobrança, medo e sensação de atraso.',ativar:['Divida grandes metas em passos pequenos e celebre cada um.','Crie uma rotina estável: ela transforma o peso em força.','Busque mentores e pessoas mais experientes; não carregue tudo sozinha.']},
Uranus:{luz:'Liberdade, criatividade, inovação e reinvenção.',sombra:'Instabilidade, rupturas bruscas, ansiedade e dificuldade de criar raízes.',ativar:['Experimente coisas novas em pequenas doses, sem largar tudo de uma vez.','Conecte-se a grupos e comunidades com ideias parecidas com as suas.','Tenha uma âncora fixa (rotina, pessoa ou prática) no meio das mudanças.']},
Neptune:{luz:'Inspiração, espiritualidade, arte, sensibilidade e compaixão.',sombra:'Ilusões, confusão, fuga da realidade e dificuldade de pôr limites.',ativar:['Medite, reze ou fique perto da água para ouvir a intuição com clareza.','Expresse a sensibilidade em arte, música ou trabalho voluntário.','Confira os fatos antes de grandes decisões e combine acordos por escrito.']},
Pluto:{luz:'Transformação profunda, poder pessoal, regeneração e magnetismo.',sombra:'Controle, ciúme, crises intensas e lutas de poder.',ativar:['Use o lugar para soltar o que já não serve: hábitos, mágoas, objetos.','Busque autoconhecimento profundo, como terapia ou escrita reflexiva.','Troque o controle por confiança: escolha o que é seu e solte o resto.']},
Node:{luz:'Sensação de propósito, crescimento e encontros de destino.',sombra:'Medo do novo e vontade de voltar para a zona de conforto.',ativar:['Dê um passo pequeno por dia na direção que te assusta e te chama.','Observe as coincidências e as pessoas que aparecem: são pistas do caminho.','Sirva a algo maior que você; o propósito se revela na ação.']}};
