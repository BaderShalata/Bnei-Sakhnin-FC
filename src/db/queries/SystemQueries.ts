import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";

class SystemQueries {

    // check if system under maintenance
    async isInMaintenanceMode(): Promise<boolean> {
        const isInMaintenanceMode = await withPrisma(() => {
            return prisma?.systemSetting.findUnique({
                where: {
                    key: 'maintenanceMode',
                },
            }) || Promise.resolve(null);
        });

        return  isInMaintenanceMode?.value === 'true';
    }

}

export default SystemQueries;
