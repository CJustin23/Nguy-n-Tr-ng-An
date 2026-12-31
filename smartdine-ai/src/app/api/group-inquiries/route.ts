import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createGroupBookingInquiry } from "@/lib/services/group-inquiry.service";
import { getEffectiveReservationPolicy } from "@/lib/services/reservation.service";

const createInquirySchema = z.object({
  customerName: z.string().min(1).max(120),
  customerPhone: z.string().min(9).max(20),
  email: z.string().max(120).optional(),
  branchCode: z.string().max(20).optional(),
  date: z.string().max(20).optional(),
  time: z.string().max(10).optional(),
  requestedTables: z.coerce.number().int().min(1).max(50).default(4),
  guestCount: z.coerce.number().int().min(1).max(300).default(16),
  subject: z.string().max(200).optional(),
  note: z.string().max(1000).optional(),
  source: z.enum(["WEB", "MOBILE_APP", "AI_CHAT"]).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin yêu cầu đặt nhiều bàn chưa hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [inquiry, policy] = await Promise.all([
      createGroupBookingInquiry(parsed.data),
      getEffectiveReservationPolicy(),
    ]);

    return NextResponse.json(
      {
        inquiry,
        contact: {
          hotline: policy.hotline,
          supportPhone: policy.supportPhone,
          email: policy.email,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể gửi yêu cầu đàm phán." },
      { status: 400 }
    );
  }
}
