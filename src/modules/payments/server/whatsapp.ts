import 'server-only';
import { WHATSAPP_ENV } from '@/config/payments';

/**
 * WhatsApp through Meta's official Cloud API. Messages a business starts must use a
 * template Meta has approved; ours takes four values in this order:
 * name, amount, due date, payment code. Nothing is sent until all three
 * env values in WHATSAPP_ENV are set (docs/payments.md).
 */
export const whatsappReady = () => Object.values(WHATSAPP_ENV).every((k) => !!process.env[k]);

export async function sendWhatsAppTemplate(to: string, lang: 'en' | 'es', values: string[]): Promise<{ sent: boolean; reason?: string }> {
  if (!whatsappReady()) return { sent: false, reason: 'WhatsApp sender not set up' };
  const phone = to.replace(/[^\d]/g, '');
  if (phone.length < 8) return { sent: false, reason: 'No usable WhatsApp number' };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env[WHATSAPP_ENV.phoneId]}/messages`, {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env[WHATSAPP_ENV.token]}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to: phone, type: 'template',
        template: {
          name: process.env[WHATSAPP_ENV.template], language: { code: lang === 'es' ? 'es' : 'en_US' },
          components: [{ type: 'body', parameters: values.map((text) => ({ type: 'text', text })) }],
        },
      }),
    });
    if (res.ok) return { sent: true };
    const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
    return { sent: false, reason: `WhatsApp ${res.status}: ${body?.error?.message ?? 'error'}`.slice(0, 300) };
  } catch (e) {
    return { sent: false, reason: (e as Error).message.slice(0, 300) };
  }
}
