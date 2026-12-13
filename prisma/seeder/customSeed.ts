import prisma from "@/custom_utils/prisma";
import {ConsoleUtils} from "./seedUtils";
import {
    createNormalizeArabicFunctions,
    ensureSearchInfra,
    refreshArabicTrgmIndex,
    refreshArabicTrgmNoSpaceIndex
} from "./core/arabicSearchHelpers";
import {seedLanguages} from "./core/languagesSeeder";
import {seedMediaUploadProcesses} from "./project/mediaUploadProcessesSeeder";
import {seedPermissions} from "./core/permissionsSeeder";
import {seedRoles} from "./core/rolesSeeder";
import {seedUsers} from "./core/usersSeeder";
import {seedSliders} from "./data/project/seedSliders";
import {seedCountries} from "./core/countriesSeeder";
import {seedPlayersFromBambooSmart} from "./project/apiSeeds/playersSeeder.smart";
import {seedTeamsFromBambooSmart} from "./project/apiSeeds/teamsSeeder.smart";
import {seedBambooPlayerStatsByLoop} from "./project/apiSeeds/playerStatsSeeder.smart";

async function main() {

    if (prisma) {

        await createNormalizeArabicFunctions();     // defines public.normalize_arabic + public.normalize_arabic_no_space
        await ensureSearchInfra();                  // ensures extensions + base indexes
        await refreshArabicTrgmIndex();             // normalized AR index (reindex/create)
        await refreshArabicTrgmNoSpaceIndex();      // no-space AR index (reindex/create)

        await seedLanguages(prisma);
        ConsoleUtils.success("Seeded {Languages} successfully.");

        await seedMediaUploadProcesses(prisma);
        ConsoleUtils.success("Seeded {Media Upload Processes} successfully.");

        await seedPermissions(prisma);
        ConsoleUtils.success("Seeded {Permissions} successfully.");

        await seedRoles(prisma);
        ConsoleUtils.success("Seeded {Roles} successfully.");

        await seedUsers(prisma);
        ConsoleUtils.success("Seeded {Users} successfully.");

        await seedSliders(prisma);
        ConsoleUtils.success("Seeded {Sliders} successfully.");

        await seedCountries(prisma);
        ConsoleUtils.success("Seeded {Countries} successfully.");

        // API Seeds
        await seedPlayersFromBambooSmart(prisma, 15960); // Bnei Sakhnin externalNumericId
        await seedTeamsFromBambooSmart(prisma, 902); //
        await seedBambooPlayerStatsByLoop(prisma, 902, "25/26", "RegularSeason");


    } else {
        ConsoleUtils.error("Prisma not found");
    }
}


main()
    .then(() => prisma?.$disconnect())
    .catch(async (e) => {
        ConsoleUtils.error(e);

        await prisma?.$disconnect();
        process.exit();
    });

