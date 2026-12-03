const crypto = require("crypto");

const MAX_QTY = 20;
const SIZES = new Set(["M", "L"]);
const PAY_METHODS = new Set(["cash", "gcash", "card"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{1,11}$/;

function generateOrderRef() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SMT-${datePart}-${randPart}`;
}

function validateOrderPayload(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }

  const customer = body.customer || {};
  const firstName = typeof customer.firstName === "string" ? customer.firstName.trim() : "";
  const lastName = typeof customer.lastName === "string" ? customer.lastName.trim() : "";
  const phone = typeof customer.phone === "string" ? customer.phone.trim() : "";
  const email = typeof customer.email === "string" ? customer.email.trim() : "";
  const paymentMethod = typeof body.paymentMethod === "string"
    ? body.paymentMethod.trim().toLowerCase()
    : "";

  if (!firstName) return { ok: false, errors: ["Customer first name is required."] };
  if (!phone) return { ok: false, errors: ["Customer mobile number is required."] };
  if (!PHONE_REGEX.test(phone)) {
    return { ok: false, errors: ["Mobile number must be digits only (up to 11 digits)."] };
  }
  if (email && !EMAIL_REGEX.test(email)) {
    return { ok: false, errors: ["Customer email format is invalid."] };
  }
  if (!PAY_METHODS.has(paymentMethod)) {
    return { ok: false, errors: ["Invalid payment method. Must be cash, gcash, or card."] };
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { ok: false, errors: ["Order must contain at least one item."] };
  }

  const cleanItems = [];
  for (let i = 0; i < body.items.length; i++) {
    const item = body.items[i];
    if (!item || typeof item !== "object") {
      return { ok: false, errors: [`Item at index ${i} is invalid.`] };
    }
    if (typeof item.id !== "string" || !item.id.trim()) {
      return { ok: false, errors: [`Item at index ${i} is missing a valid product ID.`] };
    }
    if (!SIZES.has(item.size)) {
      return { ok: false, errors: [`Item at index ${i} has an invalid size (must be M or L).`] };
    }
    const qty = Number(item.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      return { ok: false, errors: [`Item at index ${i} quantity must be an integer between 1 and ${MAX_QTY}.`] };
    }
    cleanItems.push({ id: item.id.trim(), size: item.size, qty });
  }

  return {
    ok: true,
    data: {
      customer: { firstName, lastName, phone, email },
      paymentMethod,
      items: cleanItems
    }
  };
}

module.exports = {
  MAX_QTY,
  SIZES,
  PAY_METHODS,
  generateOrderRef,
  validateOrderPayload
};
