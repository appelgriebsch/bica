import type { ServiceScene } from "./types";

/**
 * Service Scenes (#173, ADR 0032): scripted public-service situations offered from
 * Practice. Static data in the precached bundle, images under /scenes/ — text and
 * audio work offline; only `scenarioId` (Conversas) needs internet. Each scene links
 * to a matching lesson whose words feed Palavras when finished, and 1:1 to a
 * Conversas partner that carries the register. Lines are written in the stated
 * register; the setting says it in words ("Falam de você.").
 */
export const serviceScenes: ServiceScene[] = [
  {
    id: "service-marcar-consulta",
    level: "A2",
    minutes: 8,
    title: "Booking a consulta",
    titlePt: "Marcar consulta",
    setting:
      "You are on the phone with the receção of the centro de saúde, weekday morning. Book a consulta with o médico de família and confirm the time. Falam de você.",
    partner: "The receptionist at the centro de saúde",
    lines: [
      {
        speaker: "You",
        pt: "Bom dia. Estou — posso falar com a receção, por favor?",
        en: "Good morning. Speaking — may I speak with reception, please?",
      },
      { speaker: "Receptionist", pt: "Sim, diga. Em que posso ajudar?", en: "Yes, go ahead. How can I help?" },
      {
        speaker: "You",
        pt: "Queria marcar uma consulta com o médico de família, se faz favor.",
        en: "I'd like to book an appointment with the family doctor, please.",
      },
      {
        speaker: "Receptionist",
        pt: "É utente deste centro? Tem o número de utente?",
        en: "Are you registered at this centre? Do you have your utente number?",
      },
      { speaker: "You", pt: "Sim, sou utente. Tenho o número aqui.", en: "Yes, I'm registered. I have the number here." },
      {
        speaker: "Receptionist",
        pt: "Para quando? Temos quinta-feira às dez ou às quinze.",
        en: "For when? We have Thursday at ten or at three.",
      },
      { speaker: "You", pt: "Quinta-feira às dez fica bem. Obrigado!", en: "Thursday at ten is fine. Thank you!" },
      { speaker: "Receptionist", pt: "Está marcado. Até quinta-feira!", en: "It's booked. See you Thursday!" },
    ],
    image: "/scenes/centro-saude.jpg",
    lessonId: "a2-saude",
    scenarioId: "marcar-consulta",
  },
  {
    id: "service-pedir-nif",
    level: "A2",
    minutes: 8,
    title: "Asking for a NIF",
    titlePt: "Pedir o NIF",
    setting:
      "You are at the counter of a repartição das Finanças in Lisbon, weekday morning. Ask for your NIF and your Segurança Social number, show your passport. Falam de você.",
    partner: "The clerk at the Finanças counter",
    lines: [
      { speaker: "You", pt: "Bom dia. Queria pedir o meu NIF, por favor.", en: "Good morning. I'd like to request my NIF, please." },
      { speaker: "Clerk", pt: "Bom dia. Tem o passaporte consigo?", en: "Good morning. Do you have your passport with you?" },
      { speaker: "You", pt: "Sim, aqui está. Sou novo residente em Portugal.", en: "Yes, here it is. I'm a new resident in Portugal." },
      { speaker: "Clerk", pt: "Muito bem. Qual é a sua morada cá em Portugal?", en: "Very well. What's your address here in Portugal?" },
      { speaker: "You", pt: "Rua das Flores, doze, em Lisboa.", en: "Rua das Flores, number twelve, in Lisbon." },
      { speaker: "Clerk", pt: "O seu NIF é este aqui. A Segurança Social manda a carta para casa.", en: "Here is your NIF. Social security sends the letter home." },
      { speaker: "You", pt: "Obrigado. E o Cartão de Cidadão — é aqui?", en: "Thank you. And the Citizen Card — is that here?" },
      { speaker: "Clerk", pt: "Sim, vá ao guichê três e tire uma senha.", en: "Yes, go to counter three and take a ticket." },
    ],
    image: "/scenes/ticket.jpg",
    lessonId: "a2-papeis",
    scenarioId: "pedir-nif",
  },
  {
    id: "service-empadronamento",
    level: "A2",
    minutes: 8,
    title: "A certificate of residence",
    titlePt: "O atestado de residência",
    setting:
      "You are at the counter of the junta de freguesia of your parish, weekday morning. Ask for o atestado de residência with a comprovativo de morada. Falam de você.",
    partner: "The clerk at the junta de freguesia",
    lines: [
      {
        speaker: "You",
        pt: "Bom dia. Queria pedir um atestado de residência, por favor.",
        en: "Good morning. I'd like to ask for a certificate of residence, please.",
      },
      {
        speaker: "Clerk",
        pt: "Bom dia. Tem um comprovativo de morada? Contrato de arrendamento ou uma fatura?",
        en: "Good morning. Do you have proof of address? A rental contract or a bill?",
      },
      {
        speaker: "You",
        pt: "Sim, tenho o contrato de arrendamento aqui.",
        en: "Yes, I have the rental contract here.",
      },
      {
        speaker: "Clerk",
        pt: "Muito bem. Qual é a sua morada cá em Portugal?",
        en: "Very well. What's your address here in Portugal?",
      },
      {
        speaker: "You",
        pt: "Avenida da Liberdade, cem, terceiro direito, em Lisboa.",
        en: "Avenida da Liberdade, number one hundred, third floor right, in Lisbon.",
      },
      {
        speaker: "Clerk",
        pt: "Muito bem. Vou preparar o atestado. Ainda não tratou do NIF?",
        en: "Very well. I'll prepare the certificate. Haven't you sorted your NIF yet?",
      },
      {
        speaker: "You",
        pt: "Ainda não. Onde é que trato disso?",
        en: "Not yet. Where do I sort that out?",
      },
      {
        speaker: "Clerk",
        pt: "Nas Finanças. Leve o passaporte e o atestado.",
        en: "At the tax office. Take your passport and the certificate.",
      },
    ],
    image: "/scenes/doorway.jpg",
    lessonId: "a2-empadronamento",
    scenarioId: "empadronamento",
  },
  {
    id: "service-imt",
    level: "A2",
    minutes: 8,
    title: "Exchanging a driving licence",
    titlePt: "Trocar a carta de condução",
    setting:
      "You are at the IMT in Lisbon with your foreign driving licence. Exchange it for a Portuguese carta de condução and ask about the prazo. Falam de você.",
    partner: "The clerk at the IMT",
    lines: [
      {
        speaker: "You",
        pt: "Bom dia. Queria trocar a minha carta de condução estrangeira, por favor.",
        en: "Good morning. I'd like to exchange my foreign driving licence, please.",
      },
      {
        speaker: "Clerk",
        pt: "Claro. De que país é a carta?",
        en: "Of course. Which country is the licence from?",
      },
      { speaker: "You", pt: "É uma carta alemã.", en: "It's a German licence." },
      {
        speaker: "Clerk",
        pt: "Cartas da União Europeia trocam-se diretamente. Tem o passaporte e o comprovativo de morada?",
        en: "EU licences exchange directly. Do you have your passport and proof of address?",
      },
      { speaker: "You", pt: "Sim, tenho os dois aqui.", en: "Yes, I have both here." },
      {
        speaker: "Clerk",
        pt: "Então preenche este formulário. O prazo é de cerca de um mês.",
        en: "Then fill in this form. The processing time is about a month.",
      },
      {
        speaker: "You",
        pt: "E o seguro do carro — também é aqui?",
        en: "And car insurance — is that here too?",
      },
      {
        speaker: "Clerk",
        pt: "Não, o seguro faz numa seguradora. Aqui é só a carta.",
        en: "No, insurance is with an insurer. Here it's only the licence.",
      },
    ],
    image: "/scenes/street.jpg",
    lessonId: "a2-imt",
    scenarioId: "imt-carta",
  },
  {
    id: "service-irs",
    level: "A2",
    minutes: 8,
    title: "The IRS tax return",
    titlePt: "A declaração de IRS",
    setting:
      "You are at a repartição das Finanças in spring, weekday morning. Ask about your declaração de IRS — the prazo and o reembolso. Falam de você.",
    partner: "The clerk at as Finanças",
    lines: [
      {
        speaker: "You",
        pt: "Bom dia. Tenho uma dúvida sobre a minha declaração de IRS.",
        en: "Good morning. I have a question about my IRS tax return.",
      },
      {
        speaker: "Clerk",
        pt: "Diga. Já entregou a declaração este ano?",
        en: "Go ahead. Have you submitted the return this year?",
      },
      { speaker: "You", pt: "Ainda não. Qual é o prazo?", en: "Not yet. What's the deadline?" },
      {
        speaker: "Clerk",
        pt: "Até ao fim de junho. Pode entregar online no Portal das Finanças.",
        en: "Until the end of June. You can submit online on the Tax Portal.",
      },
      {
        speaker: "You",
        pt: "E se eu tiver direito a reembolso?",
        en: "And if I'm entitled to a refund?",
      },
      {
        speaker: "Clerk",
        pt: "O reembolso cai na sua conta depois da análise.",
        en: "The refund lands in your account after the review.",
      },
      {
        speaker: "You",
        pt: "Percebi. Obrigado pela ajuda!",
        en: "I see. Thank you for your help!",
      },
      { speaker: "Clerk", pt: "De nada. Bom dia!", en: "You're welcome. Good morning!" },
    ],
    image: "/scenes/ticket.jpg",
    lessonId: "a2-irs",
    scenarioId: "irs-declaracao",
  },
  {
    id: "service-seguranca-social",
    level: "A2",
    minutes: 8,
    title: "A Segurança Social appointment",
    titlePt: "Um atendimento na Segurança Social",
    setting:
      "You are at the counter of the Segurança Social, weekday morning. Mark an atendimento about um subsídio and bring your documentos. Falam de você.",
    partner: "The clerk at the Segurança Social",
    lines: [
      {
        speaker: "You",
        pt: "Bom dia. Queria marcar um atendimento, por favor.",
        en: "Good morning. I'd like to book an appointment, please.",
      },
      { speaker: "Clerk", pt: "Bom dia. Para que assunto?", en: "Good morning. What is it about?" },
      {
        speaker: "You",
        pt: "Tenho uma dúvida sobre um subsídio de desemprego.",
        en: "I have a question about unemployment benefit.",
      },
      {
        speaker: "Clerk",
        pt: "Tem o seu número de beneficiário?",
        en: "Do you have your beneficiary number?",
      },
      { speaker: "You", pt: "Sim, tenho aqui.", en: "Yes, I have it here." },
      {
        speaker: "Clerk",
        pt: "Então amanhã às dez pode vir cá. Traga o documento de identificação.",
        en: "Then you can come tomorrow at ten. Bring your ID document.",
      },
      {
        speaker: "You",
        pt: "Amanhã às dez fica bem. Obrigado!",
        en: "Tomorrow at ten is fine. Thank you!",
      },
      { speaker: "Clerk", pt: "De nada. Até amanhã!", en: "You're welcome. See you tomorrow!" },
    ],
    image: "/scenes/office.jpg",
    lessonId: "a2-seguranca-social",
    scenarioId: "seguranca-social",
  },
];
