import dotenv from "dotenv";

async function main() {
    // Load .env first
    dotenv.config({ path: ".env" });

    // Load .env.local and override values if duplicated
    dotenv.config({ path: ".env.local", override: true });

    // Optional: small debug to verify env is loaded
    // console.log("NEXT_PUBLIC_BASE_BACKEND_API =", process.env.NEXT_PUBLIC_BASE_BACKEND_API);

    // Now run the real seed script after env is loaded
    await import("./customSeed");
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
