/**
 * Guest liability waiver (Geoff, 2026-Dec-07): short, plain, English and Spanish.
 * Change WAIVER_VERSION whenever the wording changes; each signature records the
 * version it was signed against, so older signatures stay tied to the text they saw.
 */
export const WAIVER_VERSION = '2026-12-07';

export interface WaiverText {
  title: string;
  intro: string;
  points: string[];
  agree: string;
  nameLabel: string;
  sign: string;
  signed: string;
  signedOn: string;
  notFound: string;
}

export const WAIVER: Record<'en' | 'es', WaiverText> = {
  en: {
    title: 'Guest Waiver',
    intro: 'Welcome to Anamaya. Before your stay, please read and sign this short waiver.',
    points: [
      'I take part in yoga, surfing, hiking, swimming, excursions and other activities by my own choice, and I understand they carry some risk of injury.',
      'I am in good enough health to take part, I will tell the teacher or staff about any condition or injury, and I will stop if something does not feel right.',
      'I will follow staff instructions and use common sense around the pool, the ocean, the jungle and the hillside paths.',
      'I accept responsibility for my own safety and belongings, and I release Anamaya, its owners and staff from claims for injury, loss or damage, except in cases of their gross negligence.',
      'In an emergency, I allow Anamaya staff to arrange medical care for me at my own cost.',
    ],
    agree: 'I have read this waiver and I agree to it.',
    nameLabel: 'Type your full name to sign',
    sign: 'Sign waiver',
    signed: 'Thank you, your waiver is signed.',
    signedOn: 'Signed on',
    notFound: 'This waiver link is not valid. Please ask your retreat leader or Anamaya for a new one.',
  },
  es: {
    title: 'Exoneración del huésped',
    intro: 'Bienvenido a Anamaya. Antes de tu estadía, por favor lee y firma esta breve exoneración.',
    points: [
      'Participo en yoga, surf, caminatas, natación, excursiones y otras actividades por decisión propia, y entiendo que implican algún riesgo de lesión.',
      'Tengo la salud suficiente para participar, informaré al profesor o al personal de cualquier condición o lesión, y me detendré si algo no se siente bien.',
      'Seguiré las indicaciones del personal y usaré el sentido común en la piscina, el mar, la selva y los senderos de la montaña.',
      'Acepto la responsabilidad por mi propia seguridad y mis pertenencias, y libero a Anamaya, sus dueños y su personal de reclamos por lesión, pérdida o daño, salvo en casos de negligencia grave de su parte.',
      'En una emergencia, autorizo al personal de Anamaya a coordinar atención médica para mí, a mi propio costo.',
    ],
    agree: 'He leído esta exoneración y estoy de acuerdo.',
    nameLabel: 'Escribe tu nombre completo para firmar',
    sign: 'Firmar exoneración',
    signed: 'Gracias, tu exoneración está firmada.',
    signedOn: 'Firmada el',
    notFound: 'Este enlace no es válido. Pide uno nuevo a tu líder de retiro o a Anamaya.',
  },
};
