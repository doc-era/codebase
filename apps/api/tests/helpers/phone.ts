export const generateUniquePhone = (countryCode: string = '1') =>
  `+${countryCode}${Math.floor(Math.random() * 9000000000) + 1000000000}`;
