export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const TODAY = { spring: 'blossom', summer: 'sunshine', autumn: 'falling leaves', winter: 'snow', halloween: 'Halloween', christmas: 'Christmas', hogmanay: 'Hogmanay', birthday: 'your birthday' };
export const birthdayOf = (b) => `${+b.slice(3)} ${MONTHS[+b.slice(0, 2) - 1]}`;
