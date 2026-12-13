import {useModalStore} from "@nextjs-shared/shared";
import {generateUniqueString} from "@nextjs-shared/shared";
import {DialogType} from "@nextjs-shared/shared";

export function useInfoMessageModalActions() {
    const {openModal} = useModalStore();

    type MessageModalParams = {
        title: string;
        message: string;
    };

    const openInfoMessageModal = ({title, message}: MessageModalParams) => {
        openModal(generateUniqueString(), null, {
            dialogTitle: title,
            dialogMessage: message,
            showIcon: true,
            dialogType: DialogType.Info,
            dialogMaxWidthClass: "sm:max-w-xl sm:my-8 max-w-xs",
        });
    };

    return {
        openInfoMessageModal
    };
}
