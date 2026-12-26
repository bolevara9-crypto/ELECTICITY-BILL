# Current — Andhra Pradesh Electricity Bill Calculator

A small, client-side electricity bill estimator. It uses browser local storage; no backend or package install is needed.

## Run it

Serve this folder with any static HTTP server (ES modules do not run reliably from a `file://` URL). For example, with Python installed:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Tariff coverage

The initial data includes FY 2026–27 Category I (A) Domestic–LT values for each DISCOM. It uses the DISCOM-specific full-cost recovery slabs for the billed energy charge and calculates the government subsidy from the difference between those rates and the reference tariff. It also includes the domestic customer-charge bands and 6 paise/unit duty. Monthly FPPCA and loss/gain values remain month-specific.

The initial order does not supply the user's bill attachment. Add a category or charge only with a source you can verify. Each saved estimate stores the tariff configuration used at calculation time, so later edits do not rewrite history.

Tariff settings can configure per-unit and fixed FPPCA, customer-charge bands, other charges and adjustments, fixed customer/fixed bill charges, duty, and fixed/per-unit or banded subsidies. Month-specific overrides support FPPCA and adjustments. Unknown entries remain excluded and are called out on the estimate. A tariff can store the sanctioned load or a fixed charge per bill, so a new calculation can use only the two meter readings once those account-specific settings are in place.

## Supplied bill check

For the supplied 27,119 → 27,267 readings (148 units), the reference schedule yields ₹555 energy. The bill’s APEPDCL full-cost schedule yields ₹739.50: 30×₹4.38 + 45×₹5.08 + 50×₹4.83 + 23×₹6.00. Its ₹184.50 government subsidy is the difference between full-cost and reference slab charges. The complete bill arithmetic is ₹739.50 energy + ₹20 fixed + ₹50 customer + ₹8.88 duty + ₹97.65 FPPCA + ₹0.47 loss/gain − ₹184.50 subsidy = ₹732. The December 2026 monthly charges are configured from the supplied bill; no ₹732 total is hardcoded.

Source: [APERC Retail Supply Tariff Order FY 2026–27](https://www.apcpdcl.in/pdf/RST-Order-for-FY-2026-27.pdf), Table 10.3 full-cost schedule, Table 11 reference schedule, and Category I (A) Domestic–LT terms.

## Calculation checks

The slab calculator has Node's built-in test runner cases for 0, 30, 50, 75, 100, 150, 200, 300 and 500 units, including each domestic slab boundary.

```powershell
npm test
```

# ELECTICITY-BILL
