export interface BranchInfo {
  code: string;
  city: string;
  district?: string;
  address: string;
  hours: string;
  note: string;
  lat?: number;
  lng?: number;
  isActive?: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  group: "DISH" | "SPACE";
  img: string;
  subtitle: string;
}

export interface NewsArticle {
  id: number;
  slug: string;
  date: string;
  category: string;
  img: string;
  title: string;
  excerpt: string;
  paragraphs: string[];
}

export interface HeroBannerSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  isActive: boolean;
}

export interface ValuePillarItem {
  title: string;
  desc: string;
}

export interface HeroMedallionItem {
  name: string;
  label: string;
  img: string;
}

export interface SiteProfileConfig {
  brandName: string;
  tagline: string;
  heroPill: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroExploreBtnLabel: string;
  heroQrBtnLabel: string;
  heroMedallions: HeroMedallionItem[];
  valuePillars: ValuePillarItem[];
  welcomeImages: string[];
  featuredMenuBadge: string;
  menuHeaderBadge: string;
  menuHeaderTitle: string;
  menuHeaderSubtitle: string;
  gallerySectionTitle: string;
  gallerySectionSubtitle: string;
  newsSectionTitle: string;
  newsSectionSubtitle: string;
  appGuideBadge: string;
  appGuideTitle: string;
  appGuideSubtitle: string;
  appGuideHeadline: string;
  appGuideBody: string;
  appGuideSteps: ValuePillarItem[];
  aboutBadge: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutValues: ValuePillarItem[];
  hotline: string;
  supportPhone: string;
  email: string;
  openingHours: string;
  storyHeadline: string;
  storyBody1: string;
  storyBody2: string;
  promoStripText: string;
  showPromoStrip: boolean;
  footerCopyright: string;
  footerCredit: string;
}

export const DEFAULT_SITE_PROFILE: SiteProfileConfig = {
  brandName: "SmartDine Việt Nam",
  tagline: "Việt Nam · Hương Vị Hà Thành Chuẩn Vị",
  heroPill: "Bếp Việt & Trợ lý AI SmartDine",
  heroTitle: "SmartDine Việt Nam",
  heroSubtitle: "Hương Vị Hà Thành · Dễ Thương & An Toàn Dị Ứng",
  heroImageUrl: "/images/dish-pho.jpg",
  heroExploreBtnLabel: "Khám phá 30 món",
  heroQrBtnLabel: "Quét QR Mở App",
  heroMedallions: [
    { name: "Bún chả Hà Nội", label: "Bún chả", img: "/images/dish-buncha.jpg" },
    { name: "Cơm tấm sườn bì chả", label: "Cơm tấm", img: "/images/dish-comtam.jpg" },
    { name: "Lẩu gà lá é", label: "Lẩu gà lá é", img: "/images/dish-hotpot.jpg" },
  ],
  valuePillars: [
    {
      title: "An toàn dị ứng 100%",
      desc: "Minh bạch 8 nhóm dị ứng & lọc cứng tự động trên SmartDine App",
    },
    {
      title: "Đặt món & Chọn bàn App",
      desc: "Quét QR mở App — chọn món trước rồi chọn bàn trống giữ chỗ 120 phút",
    },
    {
      title: "Yum Yum! Chuẩn vị Hà Thành",
      desc: "Nước dùng ninh 12 giờ, giá niêm yết rõ ràng và tích điểm Yum Rewards",
    },
  ],
  welcomeImages: [
    "/images/dish-pho.jpg",
    "/images/dish-buncha.jpg",
    "/images/dish-comtam.jpg",
    "/images/dish-hotpot.jpg",
  ],
  featuredMenuBadge: "Món ngon nổi bật",
  menuHeaderBadge: "Thực đơn Chọn lọc",
  menuHeaderTitle: "Thực Đơn Nhà Hàng SmartDine",
  menuHeaderSubtitle: "Yum Yum · Chạm Món Để Quét QR Đặt Trên App",
  gallerySectionTitle: "Khoảnh Khắc & Món Ngon",
  gallerySectionSubtitle: "Hương vị Hà Thành",
  newsSectionTitle: "Tin Tức & Sự Kiện",
  newsSectionSubtitle: "SmartDine · Yum Yum!",
  appGuideBadge: "Đồng bộ SmartDine App",
  appGuideTitle: "Đặt Món & Chọn Bàn Qua SmartDine App",
  appGuideSubtitle: "Yum Yum · Nhanh chóng · An toàn dị ứng 100%",
  appGuideHeadline: "Quét Mã QR Hoặc Mở Đường Link Để Bắt Đầu Đặt Món",
  appGuideBody:
    "Website dùng để giới thiệu quán & trưng bày thực đơn. Để đặt món tùy chỉnh khẩu vị, chọn bàn trống giữ chỗ 120 phút và trò chuyện với Trợ lý AI lọc dị ứng, mời quý khách mở SmartDine App ngay bên dưới.",
  appGuideSteps: [
    {
      title: "Chọn món ăn & Tùy chỉnh",
      desc: "Xem 30 món Việt đặc sản, tùy chỉnh độ cay (hoặc mức đường/đá với đồ uống) rồi thêm vào giỏ.",
    },
    {
      title: "Chọn bàn trống theo giờ",
      desc: "Ngay tại giỏ hàng, chọn ngày giờ, khu vực Trong nhà / Sân vườn / VIP và xác nhận giữ bàn 120 phút.",
    },
    {
      title: "Theo dõi bếp & Trợ lý AI",
      desc: "Xem tiến độ bếp trực tiếp, gọi phục vụ bàn 1 chạm và tích điểm Yum Rewards khi thanh toán tại quầy.",
    },
  ],
  aboutBadge: "Câu chuyện SmartDine",
  aboutTitle: "Giới Thiệu SmartDine Việt Nam",
  aboutSubtitle: "Hương Vị Hà Thành · Yum Yum!",
  aboutValues: [
    {
      title: "Nước dùng 12 giờ",
      desc: "Xương ống bò ninh kỹ 12 giờ với hồi quế thảo quả cho hậu vị thanh trong tự nhiên.",
    },
    {
      title: "An toàn dị ứng 100%",
      desc: "Minh bạch 8 nhóm dị ứng phổ biến trên từng món; SmartDine App lọc cứng trước khi gọi món.",
    },
    {
      title: "Giữ bàn 120 phút",
      desc: "Chọn món xong chọn trực tiếp bàn trống theo giờ, giữ chỗ chắc chắn không trùng lịch.",
    },
    {
      title: "Tích điểm Yum Rewards",
      desc: "Phục vụ liên tục từ 09:00 đến 22:00 tất cả các ngày trong tuần tại 4 cơ sở.",
    },
  ],
  hotline: "1900 6868",
  supportPhone: "0912 345 678",
  email: "an.nguyen@smartdine.vn",
  openingHours: "09:00 – 22:00 (Thứ 2 – Chủ nhật)",
  storyHeadline:
    "Gìn giữ hương vị Hà Thành truyền thống kết hợp trải nghiệm đặt món qua App dễ thương & an toàn",
  storyBody1:
    "Với tâm huyết giữ gìn bí quyết nước dùng ninh xương ống 12 giờ ngọt thanh tự nhiên, SmartDine tuyển chọn nguồn nguyên liệu tươi mỗi sáng sớm để phục vụ 30 món Việt đặc sắc từ Phở & Bún, Cơm & Mì đến Lẩu & Nướng.",
  storyBody2:
    "Song hành cùng chất lượng bếp truyền thống, SmartDine phát triển ứng dụng SmartDine App giúp quý khách đặt món trước, chọn bàn trống giữ chỗ 120 phút chống trùng giờ và sử dụng Trợ lý AI lọc cứng 8 nhóm chất gây dị ứng an toàn 100%.",
  promoStripText:
    "Nhập mã KHAI_TRUONG_20 giảm ngay 20% trên App · Hội viên Vàng -5%, Kim Cương -10%",
  showPromoStrip: true,
  footerCopyright: "Copyright © 2026 SmartDine Việt Nam — Hương Vị Hà Thành.",
  footerCredit: "Quản trị & Vận hành bởi SmartDine CMS · Nguyễn Trường An",
};

export const DEFAULT_HERO_BANNERS: HeroBannerSlide[] = [
  {
    id: "banner-pho-12h",
    badge: "Đặc sản 12 giờ ninh xương",
    title: "Phở Bò Tái Nạm & Bún Chả Hà Thành",
    subtitle: "Đặt trước qua SmartDine App · Chọn bàn trống 30 giây, giữ chỗ 120 phút",
    imageUrl: "/images/dish-pho.jpg",
    ctaLabel: "Khám phá thực đơn",
    ctaHref: "/thuc-don",
    isActive: true,
  },
  {
    id: "banner-yum-rewards",
    badge: "Yum Rewards Bạc · Vàng · Kim Cương",
    title: "Ưu đãi Hội viên lên tới 10% mọi đơn",
    subtitle: "Tích điểm x1.2 (Vàng) và x1.5 (Kim Cương) tự động khi hoàn tất bữa",
    imageUrl: "/images/dish-hotpot.jpg",
    ctaLabel: "Mở App tích điểm",
    ctaHref: "/dat-mon",
    isActive: true,
  },
  {
    id: "banner-family-combo",
    badge: "Không gian ấm cúng 4 cơ sở",
    title: "Lẩu Gà Lá É & Nướng Than Hoa Sum Vầy",
    subtitle: "Khu Trong nhà, Sân vườn thoáng đãng & Phòng VIP 8–10 khách",
    imageUrl: "/images/dish-grill.jpg",
    ctaLabel: "Hướng dẫn đặt bàn App",
    ctaHref: "/dat-mon",
    isActive: true,
  },
];

export const BRANCHES: BranchInfo[] = [
  {
    code: "CS1",
    city: "Hà Nội",
    district: "Quận Hoàn Kiếm",
    address: "108 Lý Thường Kiệt, P. Trần Hưng Đạo, Hoàn Kiếm, Hà Nội",
    hours: "09:00 – 22:00",
    note: "Cơ sở trung tâm — Khu trong nhà & Phòng VIP",
    lat: 21.0245,
    lng: 105.8473,
  },
  {
    code: "CS2",
    city: "Hà Nội",
    district: "Quận Tây Hồ",
    address: "156 Võ Chí Công, P. Xuân La, Quận Tây Hồ, Hà Nội",
    hours: "09:00 – 22:00",
    note: "Không gian sân vườn rộng rãi, đỗ xe thuận tiện",
    lat: 21.0695,
    lng: 105.8058,
  },
  {
    code: "CS3",
    city: "Hà Nội",
    district: "Huyện Đông Anh",
    address: "Km 0+600 Võ Văn Kiệt, Đông Anh, Hà Nội",
    hours: "09:00 – 22:00",
    note: "Phục vụ khách gia đình & đoàn công tác",
    lat: 21.1327,
    lng: 105.7885,
  },
  {
    code: "CS4",
    city: "TP. Hồ Chí Minh",
    district: "Quận 1",
    address: "28 Nguyễn Huệ, P. Bến Nghé, Quận 1, TP. Hồ Chí Minh",
    hours: "09:00 – 22:00",
    note: "Chi nhánh miền Nam — Đầy đủ thực đơn 30 món",
    lat: 10.7744,
    lng: 106.7034,
  },
];

export const GALLERY_PHOTOS: GalleryItem[] = [
  {
    id: "pho-bo",
    title: "PHỞ BÒ TÁI NẠM 12 GIỜ",
    group: "DISH",
    img: "/images/dish-pho.jpg",
    subtitle: "Nước dùng ninh xương bò trong ngọt tự nhiên",
  },
  {
    id: "bun-cha",
    title: "BÚN CHẢ HÀ NỘI THAN HOA",
    group: "DISH",
    img: "/images/dish-buncha.jpg",
    subtitle: "Chả băm & ba chỉ nướng thơm lừng",
  },
  {
    id: "lau-ga",
    title: "LẨU GÀ LÁ É SUM VẦY",
    group: "DISH",
    img: "/images/dish-hotpot.jpg",
    subtitle: "Nồi lẩu ấm nồng lý tưởng cho nhóm 2–4 người",
  },
  {
    id: "com-tam",
    title: "CƠM TẤM SƯỜN BÌ CHẢ",
    group: "DISH",
    img: "/images/dish-comtam.jpg",
    subtitle: "Sườn cốt lết mật ong & chả trứng hấp",
  },
  {
    id: "cha-gio",
    title: "CHẢ GIÒ RẾ CHAY GIÒN",
    group: "DISH",
    img: "/images/dish-chagio.jpg",
    subtitle: "Vỏ rế giòn rụm dùng kèm rau thơm tươi",
  },
  {
    id: "goi-cuon",
    title: "GỎI CUỐN TÔM THỊT",
    group: "DISH",
    img: "/images/dish-goicuon.jpg",
    subtitle: "Khai vị thanh mát chuẩn vị Việt",
  },
  {
    id: "bo-nuong",
    title: "BA CHỈ BÒ MỸ NƯỚNG SỐT MÈ",
    group: "SPACE",
    img: "/images/dish-grill.jpg",
    subtitle: "Phục vụ nóng trên chảo gang tại bàn",
  },
  {
    id: "trang-mieng",
    title: "CHÈ KHÚC BẠCH HẠNH NHÂN",
    group: "SPACE",
    img: "/images/dish-dessert.jpg",
    subtitle: "Tráng miệng thanh dịu kết thúc bữa ăn trọn vẹn",
  },
];

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 1,
    slug: "bi-quyet-nuoc-dung-ninh-xuong-12-gio",
    date: "10/12/2026",
    category: "Ẩm thực truyền thống",
    img: "/images/dish-pho.jpg",
    title: "Bí quyết nước dùng ninh xương 12 giờ thanh ngọt tại SmartDine",
    excerpt:
      "Nước dùng phở được ninh từ xương ống bò tươi suốt 12 giờ kết hợp quế, hồi, thảo quả rang thơm tạo vị ngọt tự nhiên chuẩn Hà Nội xưa...",
    paragraphs: [
      "Tại SmartDine, linh hồn của mỗi tô phở bò tái nạm hay phở gà ta lá chanh nằm trọn trong nồi nước dùng được hầm liên tục suốt 12 giờ mỗi đêm từ xương ống bò tươi tuyển chọn sáng sớm.",
      "Trước khi đưa vào ninh, xương được chần kỹ và rửa sạch tạp chất, kết hợp hành tím, gừng nướng thơm và các vị thảo mộc Bắc Bộ như hoa hồi, quế chi, thảo quả rang vừa lửa để giữ độ trong veo mà vẫn dậy mùi đặc trưng.",
      "Nhờ không lạm dụng bột ngọt công nghiệp, thực khách sau khi thưởng thức vẫn cảm nhận được hậu vị ngọt dịu tự nhiên và nhẹ bụng suốt cả ngày.",
    ],
  },
  {
    id: 2,
    slug: "dat-mon-va-chon-ban-qua-smartdine-app",
    date: "08/12/2026",
    category: "Trải nghiệm số",
    img: "/images/dish-buncha.jpg",
    title: "Trải nghiệm đặt món qua App — Chọn món xong chọn bàn trong 30 giây",
    excerpt:
      "Không cần chờ đợi giờ cao điểm: thực khách chỉ cần quét mã QR trên Website để mở SmartDine App, chọn món rồi chọn ngay bàn trống giữ chỗ 120 phút...",
    paragraphs: [
      "Để giữ nguyên nét trang trọng của trang thông tin nhà hàng trên Website nhưng vẫn mang lại tốc độ gọi món hiện đại, SmartDine tách biệt hoàn toàn giữa Website PR và ứng dụng SmartDine App.",
      "Quý khách có thể xem trước thực đơn trên Website, quét mã QR bất kỳ để mở đúng món ăn đó trong SmartDine App, tùy chỉnh độ cay (hoặc mức đường/đá với đồ uống) rồi chuyển sang bước chọn bàn trống thực tế.",
      "Mỗi lượt đặt bàn giữ chỗ tự động 120 phút và chống trùng lịch ngay ở tầng giao dịch CSDL, giúp bếp chuẩn bị sẵn món nóng hổi ngay khi quý khách vừa tới quán.",
    ],
  },
  {
    id: 3,
    slug: "thuc-don-6-nhom-mon-viet-va-ai-loc-di-ung",
    date: "05/12/2026",
    category: "An toàn thực phẩm",
    img: "/images/dish-hotpot.jpg",
    title: "Thực đơn 6 nhóm món Việt & Trợ lý AI lọc cứng 8 nhóm dị ứng",
    excerpt:
      "Từ Phở & Bún, Cơm & Mì, Lẩu & Nướng đến Khai vị & Gỏi, Đồ uống, Tráng miệng — SmartDine App giúp thực khách dị ứng ăn ngon an tâm 100%...",
    paragraphs: [
      "Toàn bộ 30 món ăn tại SmartDine được phân chia khoa học thành 6 nhóm: Phở & Bún, Cơm & Mì, Lẩu & Nướng, Khai vị & Gỏi, Đồ uống và Tráng miệng.",
      "Mỗi món đều được quản lý gắn thẻ minh bạch với 8 nhóm dị ứng phổ biến gồm: Đậu phộng, Hải sản có vỏ, Sữa, Gluten, Trứng, Đậu nành, Mè và Hạt cây.",
      "Khi sử dụng Trợ lý AI trên SmartDine App, hệ thống áp dụng cơ chế lọc cứng 2 lớp trực tiếp từ SQL để loại trừ tuyệt đối món chứa thành phần khách đang tránh, đồng thời hỗ trợ gợi ý combo theo ngân sách bằng tiếng Việt tự nhiên.",
    ],
  },
  {
    id: 4,
    slug: "khong-gian-4-co-so-smartdine-ha-noi-tphcm",
    date: "01/12/2026",
    category: "Hệ thống cơ sở",
    img: "/images/dish-comtam.jpg",
    title: "Hệ thống 4 cơ sở SmartDine từ Hà Nội đến TP. Hồ Chí Minh",
    excerpt:
      "Không gian gỗ ấm cúng khu Trong nhà, Sân vườn đèn lồng lãng mạn và Phòng VIP riêng tư sẵn sàng đón tiếp thực khách dùng bữa mỗi ngày...",
    paragraphs: [
      "Từ cơ sở đầu tiên tại 108 Lý Thường Kiệt (Hoàn Kiếm, Hà Nội), SmartDine đã mở rộng phục vụ tại 156 Võ Chí Công, Km 0+600 Võ Văn Kiệt và chi nhánh 28 Nguyễn Huệ (Quận 1, TP. Hồ Chí Minh).",
      "Mỗi cơ sở được thiết kế gồm 12 bàn tiêu chuẩn phân chia rõ 3 khu vực: Trong nhà ấm cúng (2–6 khách), Sân vườn thoáng đãng (2–6 khách) và Phòng VIP riêng tư (8–10 khách).",
      "Quý khách có nhu cầu đặt tiệc nhóm hoặc tư vấn hợp tác có thể gửi yêu cầu trực tiếp tại trang Liên hệ hoặc gọi Hotline 1900 6868 từ 09:00 đến 22:00 hàng ngày.",
    ],
  },
];

export const DEFAULT_CHEFS_AND_STAFF = [
  {
    fullName: "Nguyễn Minh Khang",
    roleTitle: "Bếp trưởng Điều hành",
    department: "CHEF",
    specialty: "Nước dùng Phở 12 giờ & Ẩm thực Bắc Bộ",
    experienceYears: 15,
    phone: "0912000101",
    email: "khang.bep@smartdine.vn",
    avatarUrl: "/images/avatar-an.jpg",
    bio: "Hơn 15 năm gắn bó với nghệ thuật ninh nước dùng phở truyền thống và chuẩn hóa quy trình bếp không nhiễm chéo chất gây dị ứng.",
    shift: "08:30 – 17:30",
    status: "ACTIVE",
    showOnWeb: true,
    displayOrder: 1,
  },
  {
    fullName: "Trần Thảo Linh",
    roleTitle: "Bếp phó Chuyên Bún & Món Nướng",
    department: "CHEF",
    specialty: "Bún chả than hoa & Gia vị ướp thảo mộc",
    experienceYears: 10,
    phone: "0912000102",
    email: "linh.bep@smartdine.vn",
    avatarUrl: "/images/dish-buncha.jpg",
    bio: "Phụ trách bếp than hoa, bún chả Hà Nội và kiểm soát chất lượng nguyên liệu tươi mới đầu ngày.",
    shift: "10:00 – 20:00",
    status: "ACTIVE",
    showOnWeb: true,
    displayOrder: 2,
  },
  {
    fullName: "Lê Hoàng Nam",
    roleTitle: "Đầu bếp Trưởng Bếp Lẩu & Nướng",
    department: "CHEF",
    specialty: "Lẩu gà lá é & Các món chay thực dưỡng",
    experienceYears: 8,
    phone: "0912000103",
    email: "nam.bep@smartdine.vn",
    avatarUrl: "/images/dish-hotpot.jpg",
    bio: "Chuyên sáng tạo thực đơn Lẩu ấm và các món chay thanh đạm an toàn cho khách kiêng sữa/trứng/đậu phộng.",
    shift: "13:00 – 22:00",
    status: "ACTIVE",
    showOnWeb: true,
    displayOrder: 3,
  },
  {
    fullName: "Phạm Thu Hương",
    roleTitle: "Quản lý Sảnh & Chăm sóc Hội viên",
    department: "MANAGER",
    specialty: "Điều phối bàn VIP & Hỗ trợ Yum Rewards",
    experienceYears: 7,
    phone: "0909111222",
    email: "huong.sanh@smartdine.vn",
    avatarUrl: "/images/dish-drink.jpg",
    bio: "Điều phối lễ tân check-in giữ bàn 120 phút và chăm sóc hội viên Hạng Vàng, Kim Cương tại cơ sở trung tâm.",
    shift: "09:00 – 21:00",
    status: "ACTIVE",
    showOnWeb: true,
    displayOrder: 4,
  },
];

export const DEFAULT_PROMO_CODES = [
  {
    code: "KHAI_TRUONG_20",
    title: "Giảm 20% mừng khai trương",
    description: "Áp dụng cho đơn từ 100.000đ trở lên (giảm tối đa 100.000đ).",
    discountType: "PERCENT",
    discountValue: 20,
    minOrderAmount: 100000,
    maxDiscountAmount: 100000,
    usageLimit: 500,
    isActive: true,
  },
  {
    code: "YUM30K",
    title: "Giảm ngay 30.000đ tại quầy",
    description: "Áp dụng cho hóa đơn từ 120.000đ trên Web & SmartDine App.",
    discountType: "FIXED",
    discountValue: 30000,
    minOrderAmount: 120000,
    maxDiscountAmount: 30000,
    usageLimit: 300,
    isActive: true,
  },
];
