// Delivery prices in Rs. Edit here: website and app both use this file.
// PLACEHOLDER RATES: replace with your real ones.
// fee = city default (also used for typed-in areas). Free above `freeAbove`.
const city = (fee, areas) => ({ fee, freeAbove: 1000, areas: Object.fromEntries(areas.map(a => [a, fee])) });

module.exports = {
    'Karachi': city(150, ['DHA / Clifton', 'Gulshan-e-Iqbal', 'PECHS / Bahadurabad', 'North Nazimabad', 'Federal B Area']),
    'Lahore': city(250, ['DHA', 'Gulberg', 'Johar Town', 'Model Town', 'Bahria Town']),
    'Islamabad/Rawalpindi': city(250, ['F Sectors', 'G Sectors', 'Bahria Town', 'DHA', 'Saddar Rawalpindi']),
    'Faisalabad': city(250, ['D Ground / Peoples Colony', 'Madina Town', 'Gulberg', 'Susan Road']),
    'Sialkot': city(250, ['Cantt', 'Model Town', 'Paris Road', 'Ugoki'])
};
// To price one area differently: module.exports['Karachi'].areas['DHA / Clifton'] = 200;
