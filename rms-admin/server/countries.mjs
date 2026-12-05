// Countries the shop delivers to. Our team arranges every delivery after the order.

const countries = [
  ["GH", "Ghana"],
  ["AE", "United Arab Emirates"],
  ["AT", "Austria"],
  ["AU", "Australia"],
  ["BE", "Belgium"],
  ["BJ", "Benin"],
  ["BF", "Burkina Faso"],
  ["BR", "Brazil"],
  ["CM", "Cameroon"],
  ["CA", "Canada"],
  ["CN", "China"],
  ["CI", "Côte d'Ivoire"],
  ["DK", "Denmark"],
  ["EG", "Egypt"],
  ["ET", "Ethiopia"],
  ["FR", "France"],
  ["GM", "Gambia"],
  ["DE", "Germany"],
  ["HK", "Hong Kong"],
  ["IN", "India"],
  ["IE", "Ireland"],
  ["IT", "Italy"],
  ["JP", "Japan"],
  ["KE", "Kenya"],
  ["LR", "Liberia"],
  ["MA", "Morocco"],
  ["MX", "Mexico"],
  ["NL", "Netherlands"],
  ["NZ", "New Zealand"],
  ["NG", "Nigeria"],
  ["NO", "Norway"],
  ["PT", "Portugal"],
  ["QA", "Qatar"],
  ["RW", "Rwanda"],
  ["SA", "Saudi Arabia"],
  ["SN", "Senegal"],
  ["SL", "Sierra Leone"],
  ["SG", "Singapore"],
  ["ZA", "South Africa"],
  ["KR", "South Korea"],
  ["ES", "Spain"],
  ["SE", "Sweden"],
  ["CH", "Switzerland"],
  ["TZ", "Tanzania"],
  ["TG", "Togo"],
  ["TR", "Turkey"],
  ["UG", "Uganda"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
];

const names = new Map(countries);
const codes = new Map(countries.map(([code, name]) => [name.toLowerCase(), code]));

export function countryCode(value) {
  const raw = String(value || "").trim();
  const upper = raw.toUpperCase();
  if (names.has(upper)) return upper;
  return codes.get(raw.toLowerCase()) || "";
}

export function countryName(code) {
  return names.get(code) || "";
}

export function deliveryCountries() {
  return countries.map(([code, name]) => ({ code, name }));
}
