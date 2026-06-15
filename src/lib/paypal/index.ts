const SANDBOX = "https://api-m.sandbox.paypal.com";
const LIVE = "https://api-m.paypal.com";

export function isPayPalConfigured(): boolean {
  return Boolean(
    process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET
  );
}

export function paypalBaseUrl(): string {
  return process.env.PAYPAL_MODE === "live" ? LIVE : SANDBOX;
}

async function getAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID!;
  const secret = process.env.PAYPAL_CLIENT_SECRET!;
  const auth = Buffer.from(`${clientId}:${secret}`).toString("base64");

  const res = await fetch(`${paypalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal auth failed: ${res.status} ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export interface PayPalCreateResult {
  paypalOrderId: string;
  approveUrl: string;
}

export async function createPayPalOrder(params: {
  amountUsd: string;
  description: string;
  customId: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<PayPalCreateResult> {
  const token = await getAccessToken();

  const res = await fetch(`${paypalBaseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: {
            currency_code: process.env.PAYPAL_CURRENCY || "USD",
            value: params.amountUsd,
          },
          description: params.description,
          custom_id: params.customId.slice(0, 127),
        },
      ],
      application_context: {
        brand_name: "PixSell",
        landing_page: "NO_PREFERENCE",
        user_action: "PAY_NOW",
        return_url: params.returnUrl,
        cancel_url: params.cancelUrl,
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal create order failed: ${res.status} ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    id: string;
    links: Array<{ rel: string; href: string }>;
  };

  const approve = data.links.find((l) => l.rel === "approve");
  if (!approve?.href) {
    throw new Error("PayPal did not return approve URL");
  }

  return { paypalOrderId: data.id, approveUrl: approve.href };
}

export async function capturePayPalOrder(paypalOrderId: string): Promise<{
  captureId: string;
  amountCents: number;
}> {
  const token = await getAccessToken();

  const res = await fetch(
    `${paypalBaseUrl()}/v2/checkout/orders/${paypalOrderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PayPal capture failed: ${res.status} ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    status: string;
    purchase_units?: Array<{
      payments?: {
        captures?: Array<{
          id: string;
          amount?: { value: string; currency_code: string };
        }>;
      };
    }>;
  };

  if (data.status !== "COMPLETED") {
    throw new Error(`PayPal order status: ${data.status}`);
  }

  const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
  if (!capture?.id) {
    throw new Error("PayPal capture id missing");
  }

  const value = parseFloat(capture.amount?.value ?? "0");
  const amountCents = Math.round(value * 100);

  return { captureId: capture.id, amountCents };
}
