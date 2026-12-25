
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const ADMIN_UID = "25b0d303-4f0e-44ae-87ca-b6bd93a97664";
const RECEIPT_BUCKET = "receipts";
const MAX_RECEIPT_SIZE = 5 * 1024 * 1024;
const MIN_PASSWORD_LENGTH = 8;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

type RegistrationRole = "trainee" | "trainer";

type RegistrationData = {
  role: RegistrationRole;
  gender: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  address: string | null;
  specialty: string | null;
  bio: string | null;
  selected_plan: string | null;
  trainer_id: string | null;
};

function errorResponse(message: string, status = 400) {
  return NextResponse.json(
    { success: false, error: message },
    { status }
  );
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function validEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getFileExtension(type: string): string {
  switch (type) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "";
  }
}

function getSupabaseAdmin() {
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return createClient(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

// --------------------------------------------------
// GET: Load membership plans for trainer registration
// --------------------------------------------------

export async function GET() {
  const supabaseAdmin = getSupabaseAdmin();

  if (!supabaseAdmin) {
    console.error("Missing Supabase server environment variables.");

    return errorResponse(
      "Missing Supabase server environment variables.",
      500
    );
  }

  try {
    // Get plans assigned to the admin account.

    const { data: adminProfile, error: adminError } =
      await supabaseAdmin
        .from("users")
        .select("own_plans")
        .eq("id", ADMIN_UID)
        .maybeSingle();

    if (adminError) {
      console.error("Admin plans lookup error:", adminError);

      throw new Error("Unable to load membership plans.");
    }

    if (!adminProfile) {
      throw new Error("Admin account could not be found.");
    }

    const planIds: string[] = Array.isArray(
      adminProfile.own_plans
    )
      ? adminProfile.own_plans.map(String)
      : [];

    if (planIds.length === 0) {
      return NextResponse.json({
        success: true,
        plans: [],
        message: "No membership plans are assigned to the admin account.",
      });
    }

    // Retrieve the actual plan records.

    const { data: plans, error: plansError } =
      await supabaseAdmin
        .from("plans")
        .select("id, title, price, trainee_limit")
        .in("id", planIds);

    if (plansError) {
      console.error("Membership plans query error:", plansError);

      throw new Error("Unable to retrieve membership plans.");
    }

    // Preserve the order of the admin's own_plans array.

    const orderedPlans = planIds
      .map((id) =>
        plans?.find((plan) => String(plan.id) === id)
      )
      .filter((plan) => plan !== undefined);

    return NextResponse.json(
      {
        success: true,
        plans: orderedPlans,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to load membership plans.";

    console.error("GET REGISTRATION PLANS ERROR:", message);

    return errorResponse(message, 500);
  }
}

// --------------------------------------------------
// POST: Register trainer or trainee
// --------------------------------------------------

export async function POST(request: Request) {
  console.log("PUBLIC CREATE USER ROUTE HIT:", request.url);

  const supabaseAdmin = getSupabaseAdmin();

  if (!supabaseAdmin) {
    console.error("Missing Supabase server environment variables.", {
      hasUrl: Boolean(supabaseUrl),
      hasServiceRoleKey: Boolean(serviceRoleKey),
    });

    return errorResponse(
      "Missing Supabase server environment variables.",
      500
    );
  }

  let createdUserId: string | null = null;
  let uploadedReceiptPath: string | null = null;

  try {
    // --------------------------------------------------
    // 1. Parse request
    // --------------------------------------------------

    const contentType =
      request.headers.get("content-type") || "";

    let email = "";
    let password = "";
    let mode = "standalone_trainee";
    let country = "";
    let transferReference = "";
    let receipt: File | null = null;

    let rawData: Record<string, unknown> = {};

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();

      mode =
        cleanString(formData.get("mode")) ||
        "with_approval";

      email = cleanString(formData.get("email")).toLowerCase();
      password = cleanString(formData.get("password"));
      country = cleanString(formData.get("country"));

      transferReference = cleanString(
        formData.get("transfer_reference")
      );

      rawData = {
        role: formData.get("role"),
        gender: formData.get("gender"),
        first_name: formData.get("first_name"),
        last_name: formData.get("last_name"),
        phone: formData.get("phone"),
        address: formData.get("address"),
        specialty: formData.get("specialty"),
        bio: formData.get("bio"),
        selected_plan: formData.get("selected_plan"),
        trainer_id: formData.get("trainer_id"),
      };

      const userDataString = formData.get("userData");

      if (typeof userDataString === "string") {
        try {
          rawData = JSON.parse(userDataString);
        } catch {
          return errorResponse("Invalid registration data.");
        }
      }

      const rawReceipt = formData.get("receipt");

      if (
        rawReceipt &&
        typeof rawReceipt === "object" &&
        "arrayBuffer" in rawReceipt
      ) {
        receipt = rawReceipt as File;
      }
    } else if (contentType.includes("application/json")) {
      const body = await request.json();

      email = cleanString(body.email).toLowerCase();
      password = cleanString(body.password);

      mode =
        cleanString(body.mode) ||
        "standalone_trainee";

      country = cleanString(body.country);

      transferReference = cleanString(
        body.transfer_reference
      );

      rawData = body.userData || {};
    } else {
      return errorResponse("Unsupported request format.", 415);
    }

    // --------------------------------------------------
    // 2. Validate basic registration information
    // --------------------------------------------------

    if (!email || !validEmail(email)) {
      return errorResponse("Please enter a valid email address.");
    }

    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      return errorResponse(
        `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`
      );
    }

    const role = cleanString(rawData.role) as RegistrationRole;

    if (role !== "trainee" && role !== "trainer") {
      return errorResponse("Invalid registration role.");
    }

    const firstName = cleanString(rawData.first_name);
    const lastName = cleanString(rawData.last_name);

    if (!firstName || !lastName) {
      return errorResponse(
        "First name and last name are required."
      );
    }

    const gender = cleanString(rawData.gender) || "Male";

    const phone = cleanString(rawData.phone) || null;
    const address = cleanString(rawData.address) || null;
    const specialty = cleanString(rawData.specialty) || null;
    const bio = cleanString(rawData.bio) || null;

    const selectedPlan =
      cleanString(rawData.selected_plan) || null;

    const requestedTrainerId =
      cleanString(rawData.trainer_id) || null;

    // --------------------------------------------------
    // 3. Validate registration mode
    // --------------------------------------------------

    if (
      mode !== "standalone_trainee" &&
      mode !== "with_approval"
    ) {
      return errorResponse("Invalid registration mode.");
    }

    if (
      mode === "standalone_trainee" &&
      (role !== "trainee" || requestedTrainerId)
    ) {
      return errorResponse(
        "Standalone registration is only available to trainees without a trainer."
      );
    }

    if (
      mode === "with_approval" &&
      role === "trainee" &&
      !requestedTrainerId
    ) {
      return errorResponse(
        "Please select a trainer or register without one."
      );
    }

    if (mode === "with_approval" && !selectedPlan) {
      return errorResponse(
        "Please select a membership plan."
      );
    }

    const trainerId =
      role === "trainee" ? requestedTrainerId : null;

    const isStandaloneTrainee =
      role === "trainee" &&
      mode === "standalone_trainee" &&
      !trainerId;

    // --------------------------------------------------
    // 4. Validate selected membership plan ownership
    // --------------------------------------------------

    let selectedPlanData: {
      id: string;
      title: string;
      price: number | string;
      trainee_limit: number | null;
    } | null = null;

    if (mode === "with_approval") {
      let allowedPlanIds: string[] = [];

      if (role === "trainer") {
        // Trainers can select plans owned by the admin.

        const { data: adminProfile, error: adminError } =
          await supabaseAdmin
            .from("users")
            .select("own_plans")
            .eq("id", ADMIN_UID)
            .maybeSingle();

        if (adminError) {
          console.error("Admin plan lookup error:", adminError);

          throw new Error(
            "Unable to verify membership plans."
          );
        }

        allowedPlanIds = Array.isArray(adminProfile?.own_plans)
          ? adminProfile.own_plans.map(String)
          : [];
      } else {
        // Trainees can select plans owned by their selected trainer.

        if (!trainerId) {
          return errorResponse("Please select a trainer.");
        }

        const { data: trainerProfile, error: trainerError } =
          await supabaseAdmin
            .from("users")
            .select("id, role, status, own_plans")
            .eq("id", trainerId)
            .maybeSingle();

        if (trainerError) {
          console.error(
            "Trainer plan lookup error:",
            trainerError
          );

          throw new Error(
            "Unable to verify the selected trainer's plans."
          );
        }

        if (
          !trainerProfile ||
          trainerProfile.role !== "trainer" ||
          trainerProfile.status !== "active"
        ) {
          return errorResponse(
            "The selected trainer is unavailable."
          );
        }

        allowedPlanIds = Array.isArray(
          trainerProfile.own_plans
        )
          ? trainerProfile.own_plans.map(String)
          : [];
      }

      if (!allowedPlanIds.includes(String(selectedPlan))) {
        return errorResponse(
          role === "trainee"
            ? "The selected plan is not available from this trainer."
            : "The selected membership plan is unavailable."
        );
      }

      // Retrieve the authoritative plan and price from Supabase.

      const { data: plan, error: planError } =
        await supabaseAdmin
          .from("plans")
          .select("id, title, price, trainee_limit")
          .eq("id", selectedPlan)
          .maybeSingle();

      if (planError) {
        console.error("Plan lookup error:", planError);

        throw new Error(
          "Unable to retrieve the selected membership plan."
        );
      }

      if (!plan) {
        return errorResponse(
          "The selected membership plan could not be found."
        );
      }

      selectedPlanData = {
        id: String(plan.id),
        title: plan.title,
        price: plan.price,
        trainee_limit: plan.trainee_limit ?? null,
      };
    }

    // --------------------------------------------------
    // 5. Validate selected trainer and capacity
    // --------------------------------------------------

    if (role === "trainee" && trainerId) {
      const { data: trainer, error: trainerError } =
        await supabaseAdmin
          .from("users")
          .select("id, role, status, selected_plan")
          .eq("id", trainerId)
          .maybeSingle();

      if (trainerError) {
        console.error("Trainer lookup error:", trainerError);

        throw new Error(
          "Unable to verify the selected trainer."
        );
      }

      if (
        !trainer ||
        trainer.role !== "trainer" ||
        trainer.status !== "active"
      ) {
        return errorResponse(
          "The selected trainer is unavailable."
        );
      }

      // Capacity is based on the TRAINER'S membership plan,
      // not the trainee's selected membership plan.

      let traineeLimit = 3;

      if (trainer.selected_plan) {
        const { data: trainerPlan, error: trainerPlanError } =
          await supabaseAdmin
            .from("plans")
            .select("trainee_limit")
            .eq("id", trainer.selected_plan)
            .maybeSingle();

        if (trainerPlanError) {
          console.error(
            "Trainer capacity plan lookup error:",
            trainerPlanError
          );
        }

        if (trainerPlan?.trainee_limit != null) {
          traineeLimit = Number(trainerPlan.trainee_limit);
        }
      }

      const { count, error: countError } =
        await supabaseAdmin
          .from("users")
          .select("id", {
            count: "exact",
            head: true,
          })
          .eq("trainer_id", trainerId)
          .in("status", ["active", "pending"]);

      if (countError) {
        console.error("Trainee count error:", countError);

        throw new Error(
          "Unable to verify trainer availability."
        );
      }

      if ((count ?? 0) >= traineeLimit) {
        return errorResponse(
          "This trainer has reached their trainee capacity."
        );
      }
    }

    // --------------------------------------------------
    // 6. Validate payment and receipt
    // --------------------------------------------------

    if (!isStandaloneTrainee) {
      if (!country) {
        return errorResponse("Payment country is required.");
      }

      if (!transferReference) {
        return errorResponse(
          "Bank transfer reference is required."
        );
      }

      if (!receipt) {
        return errorResponse(
          "Please upload your payment receipt."
        );
      }

      if (
        !["image/jpeg", "image/png", "image/webp"].includes(
          receipt.type
        )
      ) {
        return errorResponse(
          "Receipt must be a JPG, PNG, or WEBP image."
        );
      }

      if (
        receipt.size <= 0 ||
        receipt.size > MAX_RECEIPT_SIZE
      ) {
        return errorResponse(
          "Receipt image must be 5 MB or smaller."
        );
      }
    }

    // --------------------------------------------------
    // 7. Prepare account data
    // --------------------------------------------------

    const status = isStandaloneTrainee
      ? "active"
      : "pending";

    const userData: RegistrationData = {
      role,
      gender,
      first_name: firstName,
      last_name: lastName,
      phone,
      address,
      specialty: role === "trainer" ? specialty : null,
      bio: role === "trainer" ? bio : null,

      // Save the trainee's selected trainer plan too.
      selected_plan: isStandaloneTrainee
        ? null
        : selectedPlan,

      trainer_id: trainerId,
    };

    const metadata = {
      ...userData,
      status,
    };

    // --------------------------------------------------
    // 8. Create Supabase Auth account
    // --------------------------------------------------

    const { data: authResult, error: authCreateError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: metadata,
      });

    if (authCreateError) {
      console.error(
        "Supabase Auth creation error:",
        authCreateError
      );

      throw new Error(authCreateError.message);
    }

    if (!authResult.user) {
      throw new Error(
        "Supabase did not return the created user."
      );
    }

    createdUserId = authResult.user.id;

    // --------------------------------------------------
    // 9. Create public.users profile
    // --------------------------------------------------

    const { error: profileInsertError } =
      await supabaseAdmin
        .from("users")
        .upsert(
          {
            id: createdUserId,
            email,
            ...userData,
            status,
          },
          {
            onConflict: "id",
          }
        );

    if (profileInsertError) {
      console.error(
        "Profile creation error:",
        profileInsertError
      );

      throw new Error(profileInsertError.message);
    }

    // --------------------------------------------------
    // 10. Upload receipt and create payment submission
    // --------------------------------------------------

    if (!isStandaloneTrainee && receipt) {
      const extension = getFileExtension(receipt.type);

      if (!extension) {
        throw new Error("Unsupported receipt image format.");
      }

      const receiptPath =
        `${createdUserId}/${crypto.randomUUID()}.${extension}`;

      const receiptBytes = new Uint8Array(
        await receipt.arrayBuffer()
      );

      const { error: uploadError } =
        await supabaseAdmin.storage
          .from(RECEIPT_BUCKET)
          .upload(receiptPath, receiptBytes, {
            cacheControl: "3600",
            upsert: false,
            contentType: receipt.type,
          });

      if (uploadError) {
        console.error("Receipt upload error:", uploadError);

        throw new Error(
          `Unable to upload receipt: ${uploadError.message}`
        );
      }

      uploadedReceiptPath = receiptPath;

      const recipientUserId =
        role === "trainer" ? ADMIN_UID : trainerId;

      const recipientRole =
        role === "trainer" ? "admin" : "trainer";

      if (!recipientUserId) {
        throw new Error(
          "Payment recipient could not be determined."
        );
      }

      const { error: paymentError } =
        await supabaseAdmin
          .from("account_payment_submissions")
          .insert({
            user_id: createdUserId,
            recipient_user_id: recipientUserId,
            recipient_role: recipientRole,
            country,
            transfer_reference: transferReference,
            receipt_path: receiptPath,
            status: "pending",
          });

      if (paymentError) {
        console.error(
          "Payment submission error:",
          paymentError
        );

        throw new Error(paymentError.message);
      }
    }

    // --------------------------------------------------
    // 11. Return successful registration
    // --------------------------------------------------

    return NextResponse.json(
      {
        success: true,
        userId: createdUserId,
        status,
        role,
        requiresApproval: status === "pending",
        selectedPlan: selectedPlanData,
        message: isStandaloneTrainee
          ? "Your account has been created successfully."
          : "Your registration and payment receipt have been submitted successfully.",
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    // --------------------------------------------------
    // 12. Roll back partial registration on failure
    // --------------------------------------------------

    const message =
      error instanceof Error
        ? error.message
        : "Unable to complete registration.";

    console.error("CREATE USER API ERROR:", message);

    if (uploadedReceiptPath) {
      const { error: removeError } =
        await supabaseAdmin.storage
          .from(RECEIPT_BUCKET)
          .remove([uploadedReceiptPath]);

      if (removeError) {
        console.error(
          "Receipt cleanup error:",
          removeError
        );
      }
    }

    if (createdUserId) {
      const { error: profileDeleteError } =
        await supabaseAdmin
          .from("users")
          .delete()
          .eq("id", createdUserId);

      if (profileDeleteError) {
        console.error(
          "Profile rollback error:",
          profileDeleteError
        );
      }

      const { error: authDeleteError } =
        await supabaseAdmin.auth.admin.deleteUser(
          createdUserId
        );

      if (authDeleteError) {
        console.error(
          "Auth rollback error:",
          authDeleteError
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
