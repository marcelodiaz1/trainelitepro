
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";
const RECEIPT_BUCKET = "receipts";
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(request: Request) {
  let createdUserId: string | null = null;
  let uploadedReceiptPath: string | null = null;

  const supabaseAdmin = createClient(
    supabaseUrl,
    serviceRoleKey,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  try {
    // 1. Authenticate the requester
    const authHeader = request.headers.get("authorization");

    // Support the Supabase session token supplied by the browser.
    // The client below also supports cookie-based sessions only if
    // the browser sends the bearer token.
    const token = authHeader?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: { user: requester }, error: authError } =
      await supabaseAdmin.auth.getUser(token);

    if (authError || !requester) {
      return NextResponse.json(
        { error: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // 2. Load requester profile
    const { data: requesterProfile, error: profileError } =
      await supabaseAdmin
        .from("users")
        .select("id, role, status")
        .eq("id", requester.id)
        .single();

    if (profileError || !requesterProfile) {
      return NextResponse.json(
        { error: "User profile not found." },
        { status: 403 }
      );
    }

    const isAdmin =
      requester.id === ADMIN_UID ||
      requesterProfile.role === "admin";

    const isTrainer = requesterProfile.role === "trainer";

    if (!isAdmin && !isTrainer) {
      return NextResponse.json(
        { error: "You are not authorized to create users." },
        { status: 403 }
      );
    }

    // 3. Parse request
    const contentType = request.headers.get("content-type") || "";

    let email = "";
    let password = "";
    let userData: Record<string, any> = {};
    let mode = "standalone_trainee";
    let country = "";
    let transferReference = "";
    let receipt: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();

      mode = String(formData.get("mode") || "with_approval");
      email = String(formData.get("email") || "").trim();
      password = String(formData.get("password") || "");
      country = String(formData.get("country") || "").trim();
      transferReference = String(
        formData.get("transfer_reference") || ""
      ).trim();

      const rawUserData = formData.get("userData");

      if (typeof rawUserData === "string") {
        userData = JSON.parse(rawUserData);
      } else {
        const role = String(formData.get("role") || "trainee");

        userData = {
          role,
          gender: String(formData.get("gender") || "Male"),
          first_name: String(formData.get("first_name") || "").trim(),
          last_name: String(formData.get("last_name") || "").trim(),
          phone: String(formData.get("phone") || "").trim() || null,
          address: String(formData.get("address") || "").trim() || null,
          specialty: String(formData.get("specialty") || "").trim() || null,
          bio: String(formData.get("bio") || "").trim() || null,
          selected_plan:
            String(formData.get("selected_plan") || "").trim() || null,
        };
      }

      const rawReceipt = formData.get("receipt");
      receipt = rawReceipt instanceof File ? rawReceipt : null;
    } else {
      const body = await request.json();

      email = String(body.email || "").trim();
      password = String(body.password || "");
      userData = body.userData || {};
      mode = body.mode || "standalone_trainee";
      country = String(body.country || "").trim();
      transferReference = String(body.transfer_reference || "").trim();
    }

    // 4. Enforce role and ownership
    const role = String(userData.role || "trainee");

    if (role !== "trainee" && role !== "trainer") {
      return NextResponse.json(
        { error: "Invalid user role." },
        { status: 400 }
      );
    }

    if (isTrainer && role !== "trainee") {
      return NextResponse.json(
        { error: "Trainers can only create trainee accounts." },
        { status: 403 }
      );
    }

    if (!isAdmin && isTrainer && requesterProfile.status !== "active") {
      return NextResponse.json(
        { error: "Your trainer account is not active." },
        { status: 403 }
      );
    }

    const trainerId = role === "trainee"
      ? isTrainer
        ? requester.id
        : userData.trainer_id || null
      : null;

    userData = {
      ...userData,
      role,
      trainer_id: trainerId,
    };

    const isStandaloneTrainee =
      mode === "standalone_trainee" &&
      role === "trainee" &&
      !trainerId;

    // 5. Validate payment requirements
    if (!isStandaloneTrainee) {
      if (!transferReference) {
        return NextResponse.json(
          { error: "Transfer reference is required." },
          { status: 400 }
        );
      }

      if (!receipt || !receipt.type.startsWith("image/")) {
        return NextResponse.json(
          { error: "Valid receipt image is required." },
          { status: 400 }
        );
      }

      if (receipt.size > MAX_RECEIPT_SIZE) {
        return NextResponse.json(
          { error: "Receipt image must be 5 MB or smaller." },
          { status: 400 }
        );
      }
    }

    if (!email || !password || password.length < 8) {
      return NextResponse.json(
        { error: "Valid email and password (at least 8 characters) are required." },
        { status: 400 }
      );
    }

    const status = isStandaloneTrainee ? "active" : "pending";

    const metadata = {
      ...userData,
      status,
    };

    // 6. Create authentication account
    const { data: authUser, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: metadata,
      });

    if (createError) throw createError;

    createdUserId = authUser.user.id;

    // 7. Create public profile
    const { error: dbError } = await supabaseAdmin
      .from("users")
      .upsert({
        id: createdUserId,
        email,
        ...userData,
        status,
      });

    if (dbError) throw dbError;

    // 8. Upload payment receipt
    if (!isStandaloneTrainee && receipt) {
      const ext = receipt.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeExt = /^[a-z0-9]+$/.test(ext) ? ext : "jpg";

      const receiptPath =
        `${createdUserId}/${crypto.randomUUID()}.${safeExt}`;

      const bytes = new Uint8Array(await receipt.arrayBuffer());

      const { error: uploadError } = await supabaseAdmin.storage
        .from(RECEIPT_BUCKET)
        .upload(receiptPath, bytes, {
          cacheControl: "3600",
          upsert: false,
          contentType: receipt.type,
        });

      if (uploadError) throw uploadError;

      uploadedReceiptPath = receiptPath;

      const { error: paymentError } = await supabaseAdmin
        .from("account_payment_submissions")
        .insert({
          user_id: createdUserId,
          recipient_user_id: role === "trainer"
            ? ADMIN_UID
            : trainerId,
          recipient_role: role === "trainer" ? "admin" : "trainer",
          country,
          transfer_reference: transferReference,
          receipt_path: receiptPath,
          status: "pending",
        });

      if (paymentError) throw paymentError;
    }

    return NextResponse.json({
      success: true,
      userId: createdUserId,
      status,
    });

  } catch (error: any) {
    if (uploadedReceiptPath) {
      await supabaseAdmin.storage
        .from(RECEIPT_BUCKET)
        .remove([uploadedReceiptPath]);
    }

    if (createdUserId) {
      await supabaseAdmin
        .from("users")
        .delete()
        .eq("id", createdUserId);

      await supabaseAdmin.auth.admin.deleteUser(createdUserId);
    }

    console.error("CREATE USER API ERROR:", error.message);

    return NextResponse.json(
      { error: error.message || "Unable to create user." },
      { status: 500 }
    );
  }
}
