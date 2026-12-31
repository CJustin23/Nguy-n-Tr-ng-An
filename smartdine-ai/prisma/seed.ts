import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  BRANCHES,
  DEFAULT_CHEFS_AND_STAFF,
  DEFAULT_HERO_BANNERS,
  DEFAULT_PROMO_CODES,
  DEFAULT_SITE_PROFILE,
  GALLERY_PHOTOS,
  NEWS_ARTICLES,
} from "../src/lib/web-pr-data";
import { MEMBERSHIP_TIERS } from "../src/lib/loyalty";

const prisma = new PrismaClient();

// 11 distinct studio dish photos on pure #FFFFFF white background (Foodgo aesthetic)
const IMG_PHO = "/images/dish-pho.jpg";
const IMG_BUNCHA = "/images/dish-buncha.jpg";
const IMG_SALAD = "/images/dish-salad.jpg";
const IMG_GOICUON = "/images/dish-goicuon.jpg";
const IMG_CHAGIO = "/images/dish-chagio.jpg";
const IMG_COMTAM = "/images/dish-comtam.jpg";
const IMG_COMGA = "/images/dish-comga.jpg";
const IMG_HOTPOT = "/images/dish-hotpot.jpg";
const IMG_GRILL = "/images/dish-grill.jpg";
const IMG_DRINK = "/images/dish-drink.jpg";
const IMG_DESSERT = "/images/dish-dessert.jpg";

export async function seedDatabase(client: PrismaClient = prisma) {
  // Clean existing rows in FK-safe order
  await client.inventoryTransaction.deleteMany();
  await client.dishRecipe.deleteMany();
  await client.ingredient.deleteMany();
  await client.purchaseRequest.deleteMany();
  await client.cashierShift.deleteMany();
  await client.waitlistEntry.deleteMany();
  await client.shiftSchedule.deleteMany();
  await client.orderItem.deleteMany();
  await client.order.deleteMany();
  await client.reservation.deleteMany();
  await client.aiInteractionLog.deleteMany();
  await client.menuItemAllergen.deleteMany();
  await client.menuItem.deleteMany();
  await client.allergen.deleteMany();
  await client.category.deleteMany();
  await client.diningTable.deleteMany();
  await client.staffMember.deleteMany();
  await client.kitchenReport.deleteMany();
  await client.promoCode.deleteMany();
  await client.siteSetting.deleteMany();
  await client.user.deleteMany();

  // 1. Allergens (8 standard allergens from SRS)
  const allergenData = [
    { code: "peanut", nameVi: "Đậu phộng / Lạc", severityNote: "Nguy cơ dị ứng cao trong nước chấm, gỏi và món trộn." },
    { code: "shellfish", nameVi: "Hải sản có vỏ (Tôm, Cua)", severityNote: "Bao gồm tôm, cua, nghêu, sò, nước dùng hải sản." },
    { code: "dairy", nameVi: "Sữa & Chế phẩm sữa", severityNote: "Bao gồm bơ, phô mai, kem tươi, sữa đặc." },
    { code: "gluten", nameVi: "Gluten / Lúa mì", severityNote: "Có trong bánh mì, mì sợi lúa mì, một số nước tương." },
    { code: "egg", nameVi: "Trứng", severityNote: "Có trong chả trứng, bánh flan, sốt mayonnaise." },
    { code: "soy", nameVi: "Đậu nành", severityNote: "Có trong đậu hũ, sữa đậu nành, nước tương." },
    { code: "sesame", nameVi: "Mè / Vừng", severityNote: "Có trong dầu mè, sốt mè rang, bánh đa mè." },
    { code: "tree_nut", nameVi: "Hạt cây (Hạt điều, Hạnh nhân)", severityNote: "Có trong các món xào hạt điều và bánh tráng miệng." },
  ];
  const allergenMap = new Map<string, number>();
  for (const a of allergenData) {
    const rec = await client.allergen.create({ data: a });
    allergenMap.set(a.code, rec.id);
  }

  // 2. Categories (6 culinary-accurate Vietnamese restaurant groups in dining order)
  const categoryData = [
    { name: "Phở & Bún", slug: "pho-bun", displayOrder: 1 },
    { name: "Cơm & Mì", slug: "com-mi", displayOrder: 2 },
    { name: "Lẩu & Nướng", slug: "lau-nuong", displayOrder: 3 },
    { name: "Khai vị & Gỏi", slug: "khai-vi", displayOrder: 4 },
    { name: "Đồ uống", slug: "do-uong", displayOrder: 5 },
    { name: "Tráng miệng", slug: "trang-mieng", displayOrder: 6 },
  ];
  const catMap = new Map<string, number>();
  for (const c of categoryData) {
    const rec = await client.category.create({ data: c });
    catMap.set(c.slug, rec.id);
  }

  // 3. 30 Vietnamese F&B Dishes (accurately categorized & photo-matched)
  const dishes: {
    category: string;
    name: string;
    description: string;
    price: number;
    imageUrl: string;
    spicyLevel: number;
    tasteTags: string[];
    isVegetarian: boolean;
    isAvailable: boolean;
    allergens: string[];
  }[] = [
    // 1. Phở & Bún (5)
    {
      category: "pho-bun",
      name: "Phở bò tái nạm",
      description: "Nước dùng xương bò hầm 12 giờ thanh ngọt tự nhiên, thịt bò tái nạm mềm và bánh phở tươi.",
      price: 65000,
      imageUrl: IMG_PHO,
      spicyLevel: 0,
      tasteTags: ["Thanh đạm", "Món nước", "Nóng ấm"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "pho-bun",
      name: "Phở gà ta lá chanh",
      description: "Thịt gà ta xé phay da giòn, nước dùng trong ngọt thanh thoảng hương lá chanh non.",
      price: 60000,
      imageUrl: IMG_PHO,
      spicyLevel: 0,
      tasteTags: ["Thanh đạm", "Món nước", "Nóng ấm"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "pho-bun",
      name: "Bún chả Hà Nội",
      description: "Chả băm và thịt ba chỉ nướng than hoa thơm lừng, ăn kèm bún tươi, đu đủ giòn và nước chấm ấm.",
      price: 60000,
      imageUrl: IMG_BUNCHA,
      spicyLevel: 0,
      tasteTags: ["Đậm đà", "Nướng than"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "pho-bun",
      name: "Bún bò Huế đặc biệt",
      description: "Nước dùng sả ớt cay nồng đậm vị, bắp bò hoa, chả cua và giò heo ninh mềm.",
      price: 72000,
      imageUrl: IMG_PHO,
      spicyLevel: 2,
      tasteTags: ["Cay nồng", "Món nước", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["shellfish"],
    },
    {
      category: "pho-bun",
      name: "Bún thái hải sản",
      description: "Nước dùng chua cay chuẩn vị Thái với tôm sú, mực tươi, nấm và rau muống chẻ.",
      price: 75000,
      imageUrl: IMG_PHO,
      spicyLevel: 2,
      tasteTags: ["Chua cay", "Món nước", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["shellfish"],
    },

    // 2. Cơm & Mì (6)
    {
      category: "com-mi",
      name: "Cơm tấm sườn bì chả",
      description: "Sườn cốt lết nướng mật ong, bì thính, chả trứng hấp và mỡ hành thơm béo.",
      price: 68000,
      imageUrl: IMG_COMTAM,
      spicyLevel: 0,
      tasteTags: ["Đậm đà", "No bụng"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["egg"],
    },
    {
      category: "com-mi",
      name: "Cơm gà xé Hội An",
      description: "Cơm nấu nước luộc gà vàng ươm, thịt gà ta xé trộn hành tây rau răm, kèm chén canh nóng.",
      price: 65000,
      imageUrl: IMG_COMGA,
      spicyLevel: 0,
      tasteTags: ["Thanh đạm", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "com-mi",
      name: "Gà xào sả ớt cơm trắng",
      description: "Đùi gà lọc xương xào sả ớt thơm cay đậm đà, ăn kèm dưa leo và cơm nóng.",
      price: 68000,
      imageUrl: IMG_COMTAM,
      spicyLevel: 2,
      tasteTags: ["Cay nồng", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "com-mi",
      name: "Mì xào bò rau cải",
      description: "Mì trứng xào lửa lớn cùng thịt bò mềm, cải thìa giòn và sốt dầu hào đậm vị.",
      price: 70000,
      imageUrl: IMG_GRILL,
      spicyLevel: 0,
      tasteTags: ["Đậm đà", "No bụng"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["gluten", "egg", "soy"],
    },
    {
      category: "com-mi",
      name: "Cơm chiên rau củ chay",
      description: "Cơm gạo dẻo chiên tơi cùng bắp Mỹ, đậu Hà Lan, cà rốt và nấm hương, hoàn toàn không trứng sữa.",
      price: 58000,
      imageUrl: IMG_COMGA,
      spicyLevel: 0,
      tasteTags: ["Chay", "Ít dầu mỡ", "Thanh đạm"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "com-mi",
      name: "Đậu hũ sốt nấm chay",
      description: "Đậu hũ non chiên vàng ôm sốt nấm đông cô thanh đạm, dùng kèm cơm trắng gạo ST25.",
      price: 55000,
      imageUrl: IMG_CHAGIO,
      spicyLevel: 0,
      tasteTags: ["Chay", "Thanh đạm"],
      isVegetarian: true,
      isAvailable: true,
      allergens: ["soy"],
    },

    // 3. Lẩu & Nướng (4)
    {
      category: "lau-nuong",
      name: "Lẩu gà lá é (nồi nhỏ 2 người)",
      description: "Nồi lẩu gà ta nấu măng tươi và lá é thơm nồng, vị cay dịu ấm bụng cho 2 người.",
      price: 220000,
      imageUrl: IMG_HOTPOT,
      spicyLevel: 1,
      tasteTags: ["Món nước", "Nóng ấm", "Cay nhẹ"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "lau-nuong",
      name: "Lẩu nấm chay thanh vị",
      description: "Nước dùng rau củ ngọt tự nhiên kèm 5 loại nấm tươi, rau xanh và bún gạo.",
      price: 195000,
      imageUrl: IMG_HOTPOT,
      spicyLevel: 0,
      tasteTags: ["Chay", "Thanh đạm", "Món nước"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "lau-nuong",
      name: "Ba chỉ bò Mỹ nướng sốt mè",
      description: "Ba chỉ bò cắt lát nướng thơm kèm sốt mè rang Nhật Bản và xà lách cuốn.",
      price: 145000,
      imageUrl: IMG_GRILL,
      spicyLevel: 0,
      tasteTags: ["Nướng than", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["sesame", "soy"],
    },
    {
      category: "lau-nuong",
      name: "Tôm sú nướng muối ớt",
      description: "Tôm sú size lớn tẩm muối ớt xanh nướng than đỏ, vị cay tê đậm vị biển.",
      price: 165000,
      imageUrl: IMG_GRILL,
      spicyLevel: 3,
      tasteTags: ["Cay nồng", "Nướng than"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["shellfish"],
    },

    // 4. Khai vị & Gỏi (6)
    {
      category: "khai-vi",
      name: "Gỏi cuốn tôm thịt",
      description: "Bánh tráng cuốn tôm tươi, thịt ba chỉ, bún và rau sống, dùng kèm tương đậu phộng.",
      price: 45000,
      imageUrl: IMG_GOICUON,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Nhẹ bụng"],
      isVegetarian: false,
      isAvailable: false, // Matches Stitch & SRS out-of-stock demo state
      allergens: ["shellfish", "peanut"],
    },
    {
      category: "khai-vi",
      name: "Salad ức gà áp chảo",
      description: "Ức gà áp chảo mềm mọng kết hợp rau xà lách thủy canh, cà chua bi và sốt chanh dây.",
      price: 85000,
      imageUrl: IMG_SALAD,
      spicyLevel: 0,
      tasteTags: ["Ít dầu mỡ", "Thanh đạm"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "khai-vi",
      name: "Chả giò rế chay giòn",
      description: "Chả giò cuốn khoai môn, nấm mèo, cà rốt chiên giòn vàng rụm, ăn kèm rau thơm.",
      price: 50000,
      imageUrl: IMG_CHAGIO,
      spicyLevel: 0,
      tasteTags: ["Chay", "Giòn rụm"],
      isVegetarian: true,
      isAvailable: true,
      allergens: ["gluten"],
    },
    {
      category: "khai-vi",
      name: "Gỏi ngó sen tôm thịt",
      description: "Ngó sen giòn trộn tôm sú, thịt heo, rau răm và đậu phộng rang giã dập.",
      price: 75000,
      imageUrl: IMG_SALAD,
      spicyLevel: 1,
      tasteTags: ["Chua ngọt", "Thanh mát"],
      isVegetarian: false,
      isAvailable: true,
      allergens: ["shellfish", "peanut"],
    },
    {
      category: "khai-vi",
      name: "Nộm hoa chuối tai heo",
      description: "Hoa chuối bào giòn trộn tai heo luộc, rau thơm và nước mắm chua ngọt không đậu phộng.",
      price: 60000,
      imageUrl: IMG_SALAD,
      spicyLevel: 1,
      tasteTags: ["Chua ngọt", "Đậm đà"],
      isVegetarian: false,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "khai-vi",
      name: "Súp bí đỏ kem tươi",
      description: "Súp bí đỏ nghiền mịn béo nhẹ với kem sữa tươi và hạt bí rang.",
      price: 55000,
      imageUrl: IMG_HOTPOT,
      spicyLevel: 0,
      tasteTags: ["Chay", "Béo nhẹ", "Thanh đạm"],
      isVegetarian: true,
      isAvailable: true,
      allergens: ["dairy"],
    },

    // 5. Đồ uống (6)
    {
      category: "do-uong",
      name: "Trà đào cam sả",
      description: "Trà đen ủ lạnh thơm hương sả tươi, cam vàng và miếng đào giòn ngọt dịu.",
      price: 35000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Ngọt dịu"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "do-uong",
      name: "Trà tắc mật ong",
      description: "Trà xanh nhài pha tắc tươi và mật ong rừng thanh mát giải nhiệt.",
      price: 30000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Chua ngọt"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "do-uong",
      name: "Nước ép dưa hấu tươi",
      description: "100% dưa hấu ép lạnh nguyên chất không đường tinh luyện.",
      price: 35000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Ít ngọt"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "do-uong",
      name: "Cà phê sữa đá Sài Gòn",
      description: "Cà phê phin Robusta đậm đà hòa quyện cùng sữa đặc béo thơm.",
      price: 32000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Đậm đà", "Ngọt béo"],
      isVegetarian: true,
      isAvailable: true,
      allergens: ["dairy"],
    },
    {
      category: "do-uong",
      name: "Nước suối đóng chai",
      description: "Nước khoáng tinh khiết ướp lạnh 500ml.",
      price: 15000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Thanh mát"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
    {
      category: "do-uong",
      name: "Coca-Cola lon",
      description: "Coca-Cola ướp lạnh 320ml dùng kèm đá viên và lát chanh.",
      price: 20000,
      imageUrl: IMG_DRINK,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Có ga"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },

    // 6. Tráng miệng (3)
    {
      category: "trang-mieng",
      name: "Chè khúc bạch hạnh nhân",
      description: "Khúc bạch kem sữa béo mịn ăn kèm nhãn nhục, nước đường phèn và hạnh nhân lát rang.",
      price: 40000,
      imageUrl: IMG_DESSERT,
      spicyLevel: 0,
      tasteTags: ["Ngọt dịu", "Thanh mát"],
      isVegetarian: true,
      isAvailable: true,
      allergens: ["dairy", "tree_nut"],
    },
    {
      category: "trang-mieng",
      name: "Bánh flan caramel",
      description: "Bánh flan trứng sữa mềm tan phủ lớp sốt caramel đắng nhẹ.",
      price: 30000,
      imageUrl: IMG_DESSERT,
      spicyLevel: 0,
      tasteTags: ["Ngọt béo", "Nhẹ bụng"],
      isVegetarian: false, // Chứa trứng gà
      isAvailable: true,
      allergens: ["egg", "dairy"],
    },
    {
      category: "trang-mieng",
      name: "Trái cây nhiệt đới theo mùa",
      description: "Đĩa trái cây tươi cắt sẵn gồm xoài chín, dưa hấu, thanh long và ổi giòn.",
      price: 45000,
      imageUrl: IMG_DESSERT,
      spicyLevel: 0,
      tasteTags: ["Thanh mát", "Chay", "Ít ngọt"],
      isVegetarian: true,
      isAvailable: true,
      allergens: [],
    },
  ];

  const dishMap = new Map<string, { id: number; price: number }>();
  for (const d of dishes) {
    const created = await client.menuItem.create({
      data: {
        categoryId: catMap.get(d.category)!,
        name: d.name,
        description: d.description,
        price: d.price,
        imageUrl: d.imageUrl,
        spicyLevel: d.spicyLevel,
        tasteTags: JSON.stringify(d.tasteTags),
        isVegetarian: d.isVegetarian,
        isAvailable: d.isAvailable,
      },
    });
    dishMap.set(d.name, { id: created.id, price: created.price });
    for (const aCode of d.allergens) {
      const aId = allergenMap.get(aCode);
      if (aId) {
        await client.menuItemAllergen.create({
          data: { menuItemId: created.id, allergenId: aId },
        });
      }
    }
  }

  // 4. Dining Tables (12 tables across INDOOR / OUTDOOR / VIP)
  const tablesData = [
    { tableCode: "T01", capacity: 2, area: "INDOOR", status: "OCCUPIED", label: "Bàn đôi gần quầy" },
    { tableCode: "T02", capacity: 4, area: "INDOOR", status: "AVAILABLE", label: "Khu trung tâm" },
    { tableCode: "T03", capacity: 4, area: "INDOOR", status: "AVAILABLE", label: "Khu trung tâm" },
    { tableCode: "T04", capacity: 2, area: "INDOOR", status: "AVAILABLE", label: "Góc yên tĩnh" },
    { tableCode: "T05", capacity: 4, area: "INDOOR", status: "AVAILABLE", label: "Gần cửa sổ" },
    { tableCode: "T06", capacity: 6, area: "INDOOR", status: "AVAILABLE", label: "Bàn gia đình" },
    { tableCode: "O01", capacity: 4, area: "OUTDOOR", status: "AVAILABLE", label: "Sân vườn thoáng" },
    { tableCode: "O02", capacity: 4, area: "OUTDOOR", status: "AVAILABLE", label: "Góc đèn lồng" },
    { tableCode: "O03", capacity: 6, area: "OUTDOOR", status: "AVAILABLE", label: "Hiên ngoài trời" },
    { tableCode: "O04", capacity: 2, area: "OUTDOOR", status: "AVAILABLE", label: "Ban công" },
    { tableCode: "VIP1", capacity: 8, area: "VIP", status: "OCCUPIED", label: "Phòng VIP Hoa Sen" },
    { tableCode: "VIP2", capacity: 10, area: "VIP", status: "AVAILABLE", label: "Phòng VIP Trúc Xanh" },
  ];
  const tableMap = new Map<string, number>();
  for (const t of tablesData) {
    const rec = await client.diningTable.create({ data: t });
    tableMap.set(t.tableCode, rec.id);
  }

  // 5. Users (Admin, Staff, Customer — Nguyễn Trường An)
  const adminHash = await bcrypt.hash("Admin1234!", 10);
  const staffHash = await bcrypt.hash("Staff1234!", 10);
  const custHash = await bcrypt.hash("Khach1234!", 10);

  const adminUser = await client.user.create({
    data: {
      fullName: "Nguyễn Trường An",
      email: "an.nguyen@smartdine.vn",
      phone: "0912345678",
      passwordHash: adminHash,
      role: "ADMIN",
      flavorPreferences: JSON.stringify(["Thanh đạm", "Không cay"]),
      allergenCodes: JSON.stringify(["peanut", "shellfish"]),
    },
  });

  await client.user.create({
    data: {
      fullName: "Đầu bếp Bếp Chính",
      email: "bep@smartdine.vn",
      phone: "0909111222",
      passwordHash: staffHash,
      role: "CHEF",
    },
  });

  await client.user.create({
    data: {
      fullName: "Nhân viên Phục vụ & Lễ tân",
      email: "phucvu@smartdine.vn",
      phone: "0909333444",
      passwordHash: staffHash,
      role: "STAFF",
    },
  });

  await client.user.createMany({
    data: [
      {
        fullName: "Quản lý Chi nhánh CS1",
        email: "quanly@smartdine.vn",
        phone: "0909555111",
        passwordHash: staffHash,
        role: "MANAGER",
      },
      {
        fullName: "Lễ tân Sảnh CS1",
        email: "letan@smartdine.vn",
        phone: "0909555222",
        passwordHash: staffHash,
        role: "RECEPTION",
      },
      {
        fullName: "Thu ngân Quầy POS",
        email: "thungan@smartdine.vn",
        phone: "0909555333",
        passwordHash: staffHash,
        role: "CASHIER",
      },
      {
        fullName: "Thủ kho Chi nhánh",
        email: "kho@smartdine.vn",
        phone: "0909555444",
        passwordHash: staffHash,
        role: "WAREHOUSE",
      },
    ],
  });

  const customerUser = await client.user.create({
    data: {
      fullName: "Nguyễn Trường An",
      email: "truongan@gmail.com",
      phone: "0912345678",
      passwordHash: custHash,
      role: "CUSTOMER",
      flavorPreferences: JSON.stringify(["Thanh đạm", "Không cay"]),
      allergenCodes: JSON.stringify(["peanut", "shellfish"]),
    },
  });

  // 6. Demo Reservations (synced with SRS & Stitch IDs)
  const res1Start = new Date("2026-12-20T19:00:00+07:00");
  const res1End = new Date(res1Start.getTime() + 120 * 60 * 1000);
  const res1 = await client.reservation.create({
    data: {
      bookingCode: "RES-20261220-8F2A",
      userId: customerUser.id,
      tableId: tableMap.get("T05")!,
      customerName: "Nguyễn Trường An",
      customerPhone: "0912345678",
      guestCount: 4,
      startTime: res1Start,
      endTime: res1End,
      status: "CONFIRMED",
      note: "Dị ứng Đậu phộng, Hải sản",
    },
  });

  const res2Start = new Date("2026-12-20T19:30:00+07:00");
  const res2End = new Date(res2Start.getTime() + 120 * 60 * 1000);
  await client.reservation.create({
    data: {
      bookingCode: "RES-20261220-9B1C",
      tableId: tableMap.get("O02")!,
      customerName: "Lê Thu Hà",
      customerPhone: "0988112233",
      guestCount: 4,
      startTime: res2Start,
      endTime: res2End,
      status: "PENDING",
      note: "Tiệc sinh nhật nhỏ",
    },
  });

  const res3Start = new Date("2026-12-20T18:00:00+07:00");
  const res3End = new Date(res3Start.getTime() + 120 * 60 * 1000);
  const res3 = await client.reservation.create({
    data: {
      bookingCode: "RES-20261220-7A0D",
      tableId: tableMap.get("VIP1")!,
      customerName: "Trần Minh Khôi",
      customerPhone: "0905445667",
      guestCount: 8,
      startTime: res3Start,
      endTime: res3End,
      status: "CHECKED_IN",
      note: "Cần 1 ghế trẻ em",
    },
  });

  // 7. Demo Orders (synced with SRS & Stitch IDs)
  const bunCha = dishMap.get("Bún chả Hà Nội")!;
  const traDao = dishMap.get("Trà đào cam sả")!;
  const coca = dishMap.get("Coca-Cola lon")!;
  const phoBo = dishMap.get("Phở bò tái nạm")!;
  const saladGa = dishMap.get("Salad ức gà áp chảo")!;
  const lauGa = dishMap.get("Lẩu gà lá é (nồi nhỏ 2 người)")!;

  await client.order.create({
    data: {
      orderCode: "ORD-20261220-015",
      userId: customerUser.id,
      tableId: tableMap.get("T05")!,
      reservationId: res1.id,
      status: "PREPARING",
      totalAmount: bunCha.price * 2 + traDao.price + coca.price,
      source: "AI_ORDER",
      allergenNote: "Đậu phộng, Hải sản",
      note: "Đặt qua Trợ lý AI gọi món tự nhiên",
      items: {
        create: [
          {
            menuItemId: bunCha.id,
            itemNameSnapshot: "Bún chả Hà Nội",
            unitPriceSnapshot: bunCha.price,
            quantity: 2,
            itemNote: "Không rau thơm",
          },
          {
            menuItemId: traDao.id,
            itemNameSnapshot: "Trà đào cam sả",
            unitPriceSnapshot: traDao.price,
            quantity: 1,
            itemNote: "Ít ngọt",
          },
          {
            menuItemId: coca.id,
            itemNameSnapshot: "Coca-Cola lon",
            unitPriceSnapshot: coca.price,
            quantity: 1,
            itemNote: "",
          },
        ],
      },
    },
  });

  await client.order.create({
    data: {
      orderCode: "ORD-20261220-016",
      tableId: tableMap.get("T02")!,
      status: "PENDING",
      totalAmount: phoBo.price * 2 + saladGa.price,
      source: "MANUAL",
      note: "Bàn khách mới vào",
      items: {
        create: [
          {
            menuItemId: phoBo.id,
            itemNameSnapshot: "Phở bò tái nạm",
            unitPriceSnapshot: phoBo.price,
            quantity: 2,
            itemNote: "1 tô không hành",
          },
          {
            menuItemId: saladGa.id,
            itemNameSnapshot: "Salad ức gà áp chảo",
            unitPriceSnapshot: saladGa.price,
            quantity: 1,
            itemNote: "",
          },
        ],
      },
    },
  });

  await client.order.create({
    data: {
      orderCode: "ORD-20261220-014",
      tableId: tableMap.get("VIP1")!,
      reservationId: res3.id,
      status: "SERVED",
      totalAmount: lauGa.price * 2 + traDao.price * 4,
      source: "AI_ORDER",
      note: "Bàn VIP 8 khách",
      items: {
        create: [
          {
            menuItemId: lauGa.id,
            itemNameSnapshot: "Lẩu gà lá é (nồi nhỏ 2 người)",
            unitPriceSnapshot: lauGa.price,
            quantity: 2,
            itemNote: "Ít cay",
          },
          {
            menuItemId: traDao.id,
            itemNameSnapshot: "Trà đào cam sả",
            unitPriceSnapshot: traDao.price,
            quantity: 4,
            itemNote: "",
          },
        ],
      },
    },
  });

  // 8. Initial AI Interaction Logs (for Admin AI Logs screen)
  await client.aiInteractionLog.createMany({
    data: [
      {
        userId: customerUser.id,
        featureType: "PARSE_ORDER",
        rawInput: "Cho anh 2 bún chả không rau thơm, 1 trà đào ít ngọt, đổi nước suối thành coca nhé",
        structuredOutput: JSON.stringify({
          status: "READY_TO_CONFIRM",
          actions: [
            { type: "ADD", item_id: bunCha.id, name: "Bún chả Hà Nội", quantity: 2, note: "Không rau thơm" },
            { type: "ADD", item_id: traDao.id, name: "Trà đào cam sả", quantity: 1, note: "Ít ngọt" },
            { type: "ADD", item_id: coca.id, name: "Coca-Cola lon", quantity: 1, note: "" },
          ],
          warnings: [],
          clarification_question: null,
        }),
        schemaValid: true,
        allergenFiltered: JSON.stringify(["peanut", "shellfish"]),
        latencyMs: 1820,
      },
      {
        userId: customerUser.id,
        featureType: "RECOMMEND",
        rawInput: "2 người dưới 350k, muốn ăn thanh đạm, dị ứng đậu phộng và hải sản",
        structuredOutput: JSON.stringify({
          summary: "Gợi ý bữa tối thanh đạm cho 2 người, loại trừ 100% đậu phộng & hải sản.",
          excluded_allergens: ["peanut", "shellfish"],
          recommendations: [
            { item_id: phoBo.id, name: "Phở bò tái nạm", suggested_qty: 2, unit_price: phoBo.price },
            { item_id: saladGa.id, name: "Salad ức gà áp chảo", suggested_qty: 1, unit_price: saladGa.price },
            { item_id: traDao.id, name: "Trà đào cam sả", suggested_qty: 2, unit_price: traDao.price },
          ],
          estimated_total: 285000,
        }),
        schemaValid: true,
        allergenFiltered: JSON.stringify(["peanut", "shellfish"]),
        latencyMs: 2140,
      },
      {
        userId: adminUser.id,
        featureType: "PARSE_ORDER",
        rawInput: "Cho 1 phần phở",
        structuredOutput: JSON.stringify({
          status: "NEEDS_CLARIFICATION",
          actions: [],
          warnings: [],
          clarification_question: "Nhà hàng hiện có Phở bò tái nạm và Phở gà ta lá chanh. Bạn muốn chọn món nào ạ?",
        }),
        schemaValid: true,
        allergenFiltered: JSON.stringify([]),
        latencyMs: 1540,
      },
    ],
  });

  // 9. Site CMS Settings & Chefs/Staff Directory
  await client.siteSetting.createMany({
    data: [
      { key: "site_profile", value: JSON.stringify(DEFAULT_SITE_PROFILE) },
      { key: "hero_banners", value: JSON.stringify(DEFAULT_HERO_BANNERS) },
      { key: "branches", value: JSON.stringify(BRANCHES) },
      { key: "gallery_photos", value: JSON.stringify(GALLERY_PHOTOS) },
      { key: "news_articles", value: JSON.stringify(NEWS_ARTICLES) },
      { key: "loyalty_config", value: JSON.stringify(MEMBERSHIP_TIERS) },
    ],
  });

  for (const staff of DEFAULT_CHEFS_AND_STAFF) {
    await client.staffMember.create({ data: staff });
  }

  for (const promo of DEFAULT_PROMO_CODES) {
    await client.promoCode.create({ data: promo });
  }

  const goiCuon = dishMap.get("Gỏi cuốn tôm thịt");
  await client.kitchenReport.create({
    data: {
      reportType: "OUT_OF_INGREDIENT",
      title: "Tạm hết tôm sú tươi buổi chiều",
      ingredientName: "Tôm sú tươi",
      affectedMenuIds: JSON.stringify(goiCuon ? [goiCuon.id] : []),
      quantityDamaged: 0,
      note: "Đầu bếp báo tạm hết nguyên liệu tôm sú; đã chuyển Gỏi cuốn tôm thịt sang Tạm hết để chờ nhập hàng sáng mai.",
      reportedByName: "Nhân viên Bếp & Lễ tân",
      status: "OPEN",
    },
  });

  return { dishesCount: dishes.length, allergensCount: allergenData.length, tablesCount: tablesData.length };
}

// Run when invoked directly via `tsx prisma/seed.ts`
const isMain = process.argv[1]?.endsWith("seed.ts");
if (isMain) {
  seedDatabase()
    .then((res) => {
      console.log(`Seeded SmartDine DB: ${res.dishesCount} dishes, ${res.allergensCount} allergens, ${res.tablesCount} tables.`);
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
