import { ready } from "../../lib/payment";
import { receive } from "../../lib/events";
export async function POST(req: Request) {
  return receive(req, ready ? process.env.RAZORPAY_WEBHOOK_SECRET! : "");
}
