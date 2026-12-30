/**
 * Data contoh, mengikuti isi layar di Figma. Bukan data rumah sakit sungguhan.
 * Nama orang, nomor telepon, dan alamat email di sini karangan.
 */

/** nama, SKU, kategori, satuan, stok, batas aman, hari sampai habis, supplier, harga satuan */
type MedicineRow = [string, string, string, string, number, number, number, string, number];

export const namedMedicines: MedicineRow[] = [
  ["Amoxicillin 500 mg", "MED-4412", "Antibiotik", "kapsul", 18, 60, 1, "kimia-farma", 850],
  ["Omeprazole injeksi 40 mg", "MED-5190", "Lambung", "vial", 9, 40, 2, "dexa-medica", 24500],
  ["Insulin Glargine 100 IU", "MED-2087", "Antidiabetes", "pena", 7, 25, 4, "kalbe-farma", 105500],
  ["Salbutamol inhaler", "MED-3105", "Pernapasan", "unit", 31, 30, 12, "kalbe-farma", 26750],
  ["Ibuprofen 400 mg", "MED-1040", "Analgesik", "tablet", 96, 90, 16, "kimia-farma", 410],
  ["Cetirizine 10 mg", "MED-1877", "Alergi", "tablet", 236, 220, 16, "kimia-farma", 410],
  ["Ceftriaxone injeksi 1 g", "MED-4420", "Antibiotik", "vial", 88, 50, 26, "dexa-medica", 19400],
  ["Loratadine 10 mg", "MED-1881", "Alergi", "tablet", 140, 80, 28, "kimia-farma", 520],
  ["Metformin 500 mg", "MED-2041", "Antidiabetes", "tablet", 640, 250, 32, "dexa-medica", 700],
  ["Ondansetron injeksi 4 mg", "MED-5163", "Lambung", "ampul", 42, 40, 33, "dexa-medica", 14800],
  ["Infus Ringer Laktat 500 ml", "MED-9001", "Cairan", "botol", 115, 100, 35, "sanbe-farma", 12600],
  ["Furosemide 40 mg", "MED-3327", "Jantung", "tablet", 104, 90, 35, "phapros", 380],
  ["Azithromycin 500 mg", "MED-4451", "Antibiotik", "tablet", 66, 60, 36, "dexa-medica", 9200],
  ["Candesartan 8 mg", "MED-3351", "Jantung", "tablet", 128, 110, 36, "kalbe-farma", 2650],
  ["Paracetamol 500 mg", "MED-1023", "Analgesik", "tablet", 1284, 400, 40, "kimia-farma", 320],
  ["Losartan 50 mg", "MED-3342", "Jantung", "tablet", 388, 150, 42, "kimia-farma", 5240],
  ["Amlodipine 10 mg", "MED-3318", "Jantung", "tablet", 512, 200, 44, "sanbe-farma", 590],
  ["Captopril 25 mg", "MED-3301", "Jantung", "tablet", 720, 250, 46, "kimia-farma", 290],
  ["Simvastatin 20 mg", "MED-3365", "Jantung", "tablet", 480, 150, 48, "kimia-farma", 640],
  ["Vitamin K injeksi 10 mg", "MED-6052", "Vitamin", "ampul", 34, 30, 51, "phapros", 7800],
  ["Ketorolac injeksi 30 mg", "MED-1066", "Analgesik", "ampul", 118, 60, 52, "sanbe-farma", 11200],
  ["Lansoprazole 30 mg", "MED-5184", "Lambung", "kapsul", 260, 100, 53, "kalbe-farma", 1750],
  ["Ciprofloxacin 500 mg", "MED-4430", "Antibiotik", "tablet", 420, 150, 54, "kimia-farma", 980],
  ["Cefadroxil 500 mg", "MED-4436", "Antibiotik", "kapsul", 275, 100, 55, "kimia-farma", 1650],
  ["Infus NaCl 0,9%", "MED-9003", "Cairan", "botol", 340, 150, 57, "sanbe-farma", 11900],
  ["Asam mefenamat 500 mg", "MED-1052", "Analgesik", "tablet", 910, 300, 58, "kimia-farma", 700],
  ["Domperidone 10 mg", "MED-5120", "Lambung", "tablet", 260, 100, 59, "kimia-farma", 460],
  ["Dexamethasone 0,5 mg", "MED-7011", "Hormon", "tablet", 900, 300, 61, "kimia-farma", 210],
  ["Methylprednisolone 4 mg", "MED-7018", "Hormon", "tablet", 310, 100, 62, "kimia-farma", 890],
  ["Asam folat 1 mg", "MED-6022", "Vitamin", "tablet", 600, 200, 64, "kimia-farma", 180],
  ["Glibenclamide 5 mg", "MED-2033", "Antidiabetes", "tablet", 350, 120, 65, "kimia-farma", 240],
  ["Zinc 20 mg", "MED-6031", "Vitamin", "tablet", 450, 150, 66, "kimia-farma", 750],
  ["Oralit sachet", "MED-5150", "Cairan", "sachet", 380, 120, 67, "kimia-farma", 900],
  ["Antasida suspensi", "MED-5102", "Lambung", "botol", 64, 30, 68, "kimia-farma", 8600],
  ["Salep hidrokortison 2,5%", "MED-8007", "Kulit", "tube", 52, 25, 70, "kimia-farma", 7400],
  ["Bisoprolol 5 mg", "MED-3374", "Jantung", "tablet", 210, 80, 71, "phapros", 1950],
  ["Ranitidine 150 mg", "MED-5177", "Lambung", "tablet", 330, 120, 72, "phapros", 420],
  ["Vitamin B kompleks", "MED-6040", "Vitamin", "tablet", 540, 200, 73, "phapros", 260],
  ["Ambroxol 30 mg", "MED-2260", "Pernapasan", "tablet", 1820, 400, 85, "kimia-farma", 390],
  ["Vitamin C 250 mg", "MED-6014", "Vitamin", "tablet", 1640, 400, 87, "kimia-farma", 400],
];

/** Obat selebihnya di daftar 96 jenis. Semuanya aman dan jarang keluar. */
export const otherMedicines: MedicineRow[] = [
  ["Meropenem injeksi 1 g", "MED-4501", "Antibiotik", "vial", 74, 30, 89, "kalbe-farma", 98000],
  ["Gabapentin 300 mg", "MED-1210", "Analgesik", "kapsul", 180, 60, 90, "kalbe-farma", 3400],
  ["Insulin Aspart 100 IU", "MED-2091", "Antidiabetes", "pena", 48, 20, 91, "kalbe-farma", 118000],
  ["Clopidogrel 75 mg", "MED-3380", "Jantung", "tablet", 240, 90, 92, "kalbe-farma", 4100],
  ["Atorvastatin 20 mg", "MED-3388", "Jantung", "tablet", 260, 90, 93, "kalbe-farma", 3700],
  ["Budesonide nebules", "MED-3120", "Pernapasan", "ampul", 90, 35, 94, "kalbe-farma", 21500],
  ["Asam traneksamat 500 mg", "MED-6101", "Lainnya", "tablet", 160, 60, 95, "kalbe-farma", 2900],
  ["Pantoprazole injeksi 40 mg", "MED-5193", "Lambung", "vial", 72, 30, 96, "kalbe-farma", 46000],
  ["Citicoline 500 mg", "MED-1301", "Saraf", "tablet", 130, 50, 97, "kalbe-farma", 8900],
  ["Infus Dextrose 5%", "MED-9005", "Cairan", "botol", 190, 80, 98, "sanbe-farma", 12100],
  ["Infus Dextrose 10%", "MED-9006", "Cairan", "botol", 110, 45, 99, "sanbe-farma", 13800],
  ["Cefotaxime injeksi 1 g", "MED-4441", "Antibiotik", "vial", 96, 40, 100, "sanbe-farma", 14900],
  ["Gentamicin injeksi 80 mg", "MED-4445", "Antibiotik", "ampul", 88, 35, 101, "sanbe-farma", 6700],
  [
    "Metronidazole infus 500 mg",
    "MED-4460",
    "Antibiotik",
    "botol",
    102,
    40,
    102,
    "sanbe-farma",
    15800,
  ],
  ["Metronidazole 500 mg", "MED-4461", "Antibiotik", "tablet", 320, 120, 103, "sanbe-farma", 410],
  ["Lidocaine injeksi 2%", "MED-1090", "Anestesi", "ampul", 140, 50, 104, "sanbe-farma", 3900],
  ["Dexamethasone injeksi 5 mg", "MED-7013", "Hormon", "ampul", 120, 45, 105, "sanbe-farma", 5200],
  [
    "Natrium diklofenak 50 mg",
    "MED-1071",
    "Analgesik",
    "tablet",
    380,
    140,
    106,
    "dexa-medica",
    520,
  ],
  ["Glimepiride 2 mg", "MED-2036", "Antidiabetes", "tablet", 280, 100, 107, "dexa-medica", 1150],
  ["Meloxicam 7,5 mg", "MED-1075", "Analgesik", "tablet", 240, 90, 108, "dexa-medica", 830],
  ["Cefixime 200 mg", "MED-4448", "Antibiotik", "kapsul", 150, 60, 109, "dexa-medica", 5600],
  ["Rosuvastatin 10 mg", "MED-3391", "Jantung", "tablet", 170, 60, 110, "dexa-medica", 6400],
  ["Levofloxacin 500 mg", "MED-4470", "Antibiotik", "tablet", 130, 50, 111, "dexa-medica", 7100],
  ["Asetosal 80 mg", "MED-3310", "Jantung", "tablet", 460, 160, 112, "phapros", 310],
  ["Kalium diklofenak 50 mg", "MED-1073", "Analgesik", "tablet", 210, 80, 113, "phapros", 610],
  ["Dimenhidrinat 50 mg", "MED-5131", "Lambung", "tablet", 260, 90, 114, "phapros", 290],
  ["Salep gentamisin 0,1%", "MED-8011", "Kulit", "tube", 58, 25, 115, "bernofarm", 6900],
  ["Krim ketokonazol 2%", "MED-8014", "Kulit", "tube", 46, 20, 116, "bernofarm", 9800],
  ["Tetes mata kloramfenikol", "MED-8102", "Mata", "botol", 62, 25, 117, "bernofarm", 8700],
  ["Kloramfenikol 250 mg", "MED-4475", "Antibiotik", "kapsul", 190, 70, 118, "bernofarm", 740],
  ["Allopurinol 100 mg", "MED-1501", "Lainnya", "tablet", 340, 120, 119, "bernofarm", 330],
  ["Kolkisin 0,5 mg", "MED-1503", "Lainnya", "tablet", 120, 45, 120, "bernofarm", 1450],
  ["Bromheksin 8 mg", "MED-2264", "Pernapasan", "tablet", 280, 100, 121, "bernofarm", 260],
  ["Sucralfate suspensi", "MED-5108", "Lambung", "botol", 54, 20, 122, "interbat", 38500],
  ["Mometasone krim 0,1%", "MED-8018", "Kulit", "tube", 40, 15, 123, "interbat", 42000],
  ["Desloratadine 5 mg", "MED-1884", "Alergi", "tablet", 150, 55, 124, "interbat", 4300],
  ["Fluconazole 150 mg", "MED-4480", "Antibiotik", "kapsul", 90, 35, 125, "interbat", 11800],
  ["Ursodeoxycholic acid 250 mg", "MED-5201", "Lambung", "kapsul", 110, 40, 126, "interbat", 9400],
  ["Mebendazole 500 mg", "MED-4490", "Lainnya", "tablet", 100, 35, 127, "interbat", 1900],
  ["Ferrous fumarate 200 mg", "MED-6060", "Vitamin", "tablet", 420, 150, 128, "ferron", 380],
  ["Kalsium laktat 500 mg", "MED-6063", "Vitamin", "tablet", 480, 160, 129, "ferron", 240],
  ["Pioglitazone 15 mg", "MED-2050", "Antidiabetes", "tablet", 140, 50, 130, "ferron", 2600],
  ["Nifedipine 10 mg", "MED-3321", "Jantung", "tablet", 230, 80, 131, "ferron", 470],
  ["Spironolactone 25 mg", "MED-3330", "Jantung", "tablet", 260, 90, 132, "ferron", 920],
  ["Vitamin D3 1000 IU", "MED-6070", "Vitamin", "tablet", 300, 100, 133, "pharos", 1700],
  ["Betahistine 6 mg", "MED-1310", "Saraf", "tablet", 220, 80, 134, "pharos", 1250],
  ["Flunarizine 5 mg", "MED-1312", "Saraf", "tablet", 160, 60, 135, "pharos", 2100],
  ["Amitriptyline 25 mg", "MED-1320", "Saraf", "tablet", 140, 50, 136, "pharos", 560],
  ["Loperamide 2 mg", "MED-5140", "Lambung", "tablet", 200, 70, 137, "pharos", 310],
  ["Povidone iodine 10%", "MED-8201", "Kulit", "botol", 86, 30, 138, "tempo-scan", 13500],
  ["Alkohol 70% 1 liter", "MED-8203", "Kulit", "botol", 74, 25, 139, "tempo-scan", 27000],
  ["Guaifenesin sirup", "MED-2270", "Pernapasan", "botol", 68, 25, 140, "tempo-scan", 11200],
  ["Paracetamol sirup 120 mg", "MED-1025", "Analgesik", "botol", 92, 35, 141, "tempo-scan", 9700],
  [
    "Neostigmine injeksi 0,5 mg",
    "MED-1095",
    "Anestesi",
    "ampul",
    60,
    20,
    142,
    "mahakam-beta",
    16400,
  ],
  ["Phenytoin 100 mg", "MED-1330", "Saraf", "kapsul", 180, 60, 143, "mahakam-beta", 1350],
  ["Haloperidol 1,5 mg", "MED-1335", "Saraf", "tablet", 150, 50, 144, "mahakam-beta", 420],
];

/** Perkiraan 30 hari yang disebut langsung di layar. Obat lain dihitung dari hari sampai habis. */
export const knownForecast: Record<string, number> = {
  "MED-4412": 430,
  "MED-5190": 95,
  "MED-2087": 52,
  "MED-3105": 74,
  "MED-1877": 420,
  "MED-1023": 940,
  "MED-1040": 176,
  "MED-3342": 271,
  "MED-1881": 150,
  "MED-3318": 342,
};

/** SKU, nomor batch, sisa, hari sampai kedaluwarsa */
export const knownBatches: [string, string, number, number][] = [
  ["MED-5190", "BTH-25-071", 2, -8],
  ["MED-5190", "BTH-26-044", 9, 228],
  ["MED-3105", "BTH-25-088", 5, 10],
  ["MED-3105", "BTH-26-052", 26, 310],
  ["MED-2087", "BTH-26-002", 3, 21],
  ["MED-2087", "BTH-26-047", 4, 260],
  ["MED-4412", "BTH-26-014", 6, 45],
  ["MED-4412", "BTH-26-031", 12, 275],
  ["MED-1877", "BTH-25-120", 80, 63],
  ["MED-1877", "BTH-26-058", 156, 420],
  ["MED-2041", "BTH-26-019", 120, 81],
  ["MED-2041", "BTH-26-061", 520, 505],
  ["MED-1023", "BTH-26-074", 1284, 290],
];

/** id, nama, kontak, telepon, hari kirim, aktif, PO tahun ini, tepat waktu, kiriman, belanja tahun ini */
export const suppliers: [
  string,
  string,
  string | null,
  string | null,
  number,
  boolean,
  number,
  number,
  number,
  number,
][] = [
  [
    "kimia-farma",
    "Kimia Farma",
    "Sari Handayani",
    "0812-5530-1974",
    2,
    true,
    41,
    37,
    39,
    84_600_000,
  ],
  ["kalbe-farma", "Kalbe Farma", "Yoga Pranata", "0813-8821-4406", 3, true, 28, 25, 27, 71_200_000],
  ["sanbe-farma", "Sanbe Farma", null, null, 4, true, 15, 11, 14, 38_400_000],
  ["dexa-medica", "Dexa Medica", "Intan Kusuma", "0857-1190-6632", 2, true, 22, 20, 21, 52_800_000],
  ["phapros", "Phapros", "Lestari Widodo", "0811-2705-8841", 3, true, 6, 5, 6, 11_200_000],
  ["bernofarm", "Bernofarm", "Arif Setiawan", "0822-6134-7705", 4, true, 6, 5, 6, 10_200_000],
  ["interbat", "Interbat", "Nadia Paramita", "0838-1029-5563", 3, true, 6, 5, 6, 9_200_000],
  ["ferron", "Ferron", "Galuh Prasetya", "0856-7741-2208", 2, true, 6, 5, 6, 8_200_000],
  ["pharos", "Pharos", "Tio Mahendra", "0819-3350-6617", 3, true, 6, 5, 6, 8_200_000],
  ["tempo-scan", "Tempo Scan", "Ayu Larasati", "0878-2263-9014", 2, true, 6, 5, 6, 7_200_000],
  ["mahakam-beta", "Mahakam Beta", "Fajar Nugroho", "0812-9908-4471", 5, true, 6, 5, 6, 6_200_000],
  ["hexpharm-jaya", "Hexpharm Jaya", "Rudi Santoso", "0821-4417-9053", 6, false, 0, 0, 0, 0],
  ["errita-pharma", "Errita Pharma", "Dewi Anjani", "0851-5082-3376", 5, false, 0, 0, 0, 0],
];

/** nama, peran, aktif, hari sejak masuk terakhir, jam, telepon */
export const users: [string, "manajer" | "staf" | "admin", boolean, number, string, string][] = [
  ["Ratna Pramesti", "manajer", true, 0, "07:55", "0819-3046-2281"],
  ["Hendra Gunawan", "manajer", true, 1, "16:20", "0812-7740-3318"],
  ["Dimas Arya", "staf", true, 0, "07:02", "0857-1190-6634"],
  ["Sekar Ayu", "staf", true, 1, "15:40", "0838-6621-9047"],
  ["Tiara Kusuma", "staf", true, 0, "06:58", "0813-2275-8106"],
  ["Reza Firmansyah", "staf", true, 0, "07:10", "0821-9034-5512"],
  ["Putu Lestari", "staf", true, 1, "21:05", "0878-4416-2093"],
  ["Yusuf Maulana", "staf", true, 1, "22:14", "0852-7703-6618"],
  ["Melati Siregar", "staf", true, 2, "14:30", "0811-3390-7724"],
  ["Andika Saputra", "staf", true, 1, "07:05", "0856-1182-4470"],
  ["Nur Aisyah", "staf", true, 1, "14:02", "0819-5567-3021"],
  ["Gilang Ramadhan", "staf", true, 3, "21:11", "0822-8841-0965"],
  ["Wulan Sasmita", "admin", true, 0, "08:10", "0813-4402-7196"],
  ["Bima Prakoso", "admin", true, 6, "09:45", "0857-3328-1140"],
  ["Bagas Wirawan", "staf", false, 78, "10:12", "0838-2217-6605"],
  ["Clara Wijaya", "staf", false, 148, "13:25", "0851-9046-3382"],
];

/** Rak B di layar Hitung stok. */
export const shelves: Record<string, string[]> = {
  b: [
    "MED-1881",
    "MED-1877",
    "MED-1040",
    "MED-1052",
    "MED-3301",
    "MED-3365",
    "MED-3342",
    "MED-3327",
  ],
};

export const places = ["Resep rawat jalan", "Bangsal Melati", "Bangsal Anggrek", "ICU", "IGD"];

/** Unit keluar per hari, dari 28 hari lalu sampai hari ini. */
export const dailyOut = [
  131, 149, 126, 168, 187, 96, 102, 138, 152, 133, 171, 190, 101, 94, 142, 147, 129, 174, 186, 98,
  106, 128, 143, 117, 161, 179, 88, 77, 151,
];
export const dailyPredicted = [
  122, 155, 137, 160, 172, 108, 108, 145, 143, 142, 164, 177, 111, 102, 138, 154, 139, 164, 177,
  109, 98, 136, 136, 129, 167, 163, 99, 86, 142,
];

/** Prediksi enam hari ke depan: jumlah unit dan jumlah jenis obat. */
export const upcoming: [number, number][] = [
  [168, 36],
  [155, 37],
  [193, 37],
  [204, 38],
  [107, 32],
  [97, 35],
];
export const upcomingByMedicine: Record<string, number[]> = {
  "MED-1023": [24, 22, 25, 27, 16, 17],
  "MED-4412": [17, 16, 19, 21, 12, 10],
  "MED-2260": [11, 10, 13, 13, 7, 6],
  "MED-2041": [10, 9, 11, 12, 6, 5],
  "MED-6014": [9, 9, 11, 12, 6, 6],
  "MED-3301": [8, 7, 9, 9, 5, 4],
  "MED-5190": [2, 1, 2, 2, 1, 1],
};

/** Total keluar 29 hari untuk obat yang disebut di laporan. */
export const monthTotals: Record<string, number> = {
  "MED-1023": 912,
  "MED-2041": 604,
  "MED-4412": 388,
  "MED-3318": 342,
  "MED-3342": 218,
  "MED-1040": 176,
  "MED-1877": 148,
  "MED-5190": 96,
  "MED-3105": 84,
  "MED-4420": 74,
};

/** Perbandingan prediksi terhadap kenyataan, dan keyakinan sistem dalam persen. */
export const predictionQuality: Record<string, [number, number]> = {
  "MED-3105": [116 / 84, 61],
  "MED-4420": [101 / 74, 62],
  "MED-1877": [109 / 148, 64],
  "MED-5190": [71 / 96, 66],
  "MED-1040": [129 / 176, 67],
  "MED-3342": [271 / 218, 68],
  "MED-4412": [452 / 388, 86],
  "MED-1023": [860 / 912, 94],
};

/** Hari ke-, jam, SKU, jumlah, tempat, pencatat. Tiga hari terakhir, sama dengan di layar Riwayat. */
type Outgoing = [number, string, string, number, string, "Dimas Arya" | "Sekar Ayu"];
const D = "Dimas Arya";
const S = "Sekar Ayu";
export const recentOutgoing: Outgoing[] = [
  [0, "08:42", "MED-4412", 14, "Resep rawat jalan", D],
  [0, "08:30", "MED-1023", 40, "Bangsal Melati", D],
  [0, "08:21", "MED-2041", 30, "Resep rawat jalan", D],
  [0, "08:05", "MED-9003", 12, "IGD", D],
  [0, "07:52", "MED-3318", 20, "Resep rawat jalan", D],
  [0, "07:40", "MED-1877", 10, "Resep rawat jalan", D],
  [0, "07:31", "MED-5190", 2, "ICU", D],
  [0, "07:18", "MED-3342", 15, "Resep rawat jalan", D],
  [0, "07:10", "MED-3105", 1, "IGD", D],
  [0, "07:05", "MED-6014", 7, "Bangsal Anggrek", D],
  [-1, "16:05", "MED-4412", 8, "Bangsal Melati", D],
  [-1, "15:48", "MED-2087", 2, "Bangsal Anggrek", D],
  [-1, "15:20", "MED-1023", 20, "Bangsal Melati", D],
  [-1, "14:32", "MED-2041", 15, "Resep rawat jalan", D],
  [-1, "13:10", "MED-3301", 10, "Resep rawat jalan", D],
  [-1, "11:42", "MED-2260", 8, "Resep rawat jalan", D],
  [-1, "10:55", "MED-5190", 3, "ICU", D],
  [-1, "10:12", "MED-3105", 2, "IGD", D],
  [-1, "09:36", "MED-1066", 4, "IGD", D],
  [-1, "08:50", "MED-1881", 5, "Resep rawat jalan", D],
  [-2, "16:03", "MED-1023", 25, "Resep rawat jalan", D],
  [-2, "15:17", "MED-2041", 18, "Bangsal Melati", S],
  [-2, "14:31", "MED-3318", 12, "Bangsal Anggrek", D],
  [-2, "13:52", "MED-3342", 10, "IGD", S],
  [-2, "11:20", "MED-4420", 6, "Resep rawat jalan", S],
  [-2, "10:34", "MED-5190", 4, "Bangsal Melati", D],
  [-2, "10:20", "MED-4412", 9, "Resep rawat jalan", D],
  [-2, "09:55", "MED-2087", 2, "Bangsal Anggrek", S],
  [-2, "08:09", "MED-3105", 2, "IGD", D],
];

export const recentIncoming: [number, string, string, number, string][] = [
  [-1, "09:15", "MED-3301", 6, "Retur Bangsal Melati"],
  [-3, "14:20", "MED-1066", 10, "Retur IGD"],
  [-5, "13:11", "MED-1023", 200, "Susulan PO-0139"],
  [-5, "13:05", "MED-2260", 200, "Susulan PO-0141"],
  [-5, "12:58", "MED-6014", 200, "Susulan PO-0141"],
  [-6, "08:05", "MED-4412", 100, "Susulan PO-0141"],
];

/** Hari-hari sebelum itu: jumlah jenis obat dan obat yang paling banyak keluar. */
export const earlierDays: { offset: number; types: number; top: [string, number][] }[] = [
  {
    offset: -3,
    types: 32,
    top: [
      ["MED-1023", 41],
      ["MED-2041", 24],
      ["MED-4412", 19],
      ["MED-3318", 14],
      ["MED-3342", 7],
      ["MED-3301", 6],
      ["MED-1877", 5],
      ["MED-4420", 5],
      ["MED-3365", 5],
      ["MED-3327", 4],
      ["MED-3351", 4],
      ["MED-2260", 4],
      ["MED-6014", 4],
      ["MED-1040", 3],
      ["MED-1881", 3],
      ["MED-9001", 3],
      ["MED-5184", 3],
      ["MED-9003", 3],
      ["MED-5190", 2],
    ],
  },
  {
    offset: -4,
    types: 37,
    top: [
      ["MED-1023", 24],
      ["MED-4412", 15],
      ["MED-2260", 10],
      ["MED-2041", 9],
      ["MED-6014", 9],
      ["MED-3301", 7],
      ["MED-5190", 1],
    ],
  },
  {
    offset: -5,
    types: 32,
    top: [
      ["MED-1023", 20],
      ["MED-4412", 11],
      ["MED-2260", 8],
      ["MED-2041", 7],
      ["MED-3301", 6],
      ["MED-6014", 6],
      ["MED-5190", 1],
    ],
  },
  {
    offset: -6,
    types: 37,
    top: [
      ["MED-1023", 21],
      ["MED-4412", 16],
      ["MED-2260", 9],
      ["MED-2041", 8],
      ["MED-6014", 8],
      ["MED-1877", 6],
      ["MED-5190", 1],
    ],
  },
  {
    offset: -7,
    types: 33,
    top: [
      ["MED-1023", 22],
      ["MED-4412", 12],
      ["MED-2041", 8],
      ["MED-2260", 8],
      ["MED-6014", 7],
      ["MED-3301", 6],
      ["MED-5190", 1],
    ],
  },
];

/** Belanja bulan-bulan sebelumnya, dalam juta rupiah, dari yang paling lama. */
export const monthlySpend = [18, 16, 21, 19, 23, 20, 17, 22, 24, 19, 26];
/** Bagian tiap supplier dari belanja bulan-bulan lama. */
export const spendShare: [string, number][] = [
  ["kimia-farma", 0.36],
  ["kalbe-farma", 0.29],
  ["dexa-medica", 0.2],
  ["sanbe-farma", 0.15],
];
/** Barang masuk sebelum jendela transaksi. Hari ke-, jumlah unit. */
export const archivedIncoming: [number, number][] = [
  [-9, 1400],
  [-12, 1504],
  [-19, 700],
  [-24, 500],
];
/** Hari ketika sebuah obat sempat kosong. */
export const stockouts: [number, string][] = [
  [-15, "MED-2087"],
  [-14, "MED-2087"],
  [-10, "MED-5190"],
];
