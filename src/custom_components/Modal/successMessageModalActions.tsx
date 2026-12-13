import {useModalStore} from "@nextjs-shared/shared";
import {generateUniqueString} from "@nextjs-shared/shared";
import {DialogType} from "@nextjs-shared/shared";

export function useSuccessMessageModalActions() {
    const {openModal} = useModalStore();

    type MessageModalParams = {
        title: string;
        message: string;
    };

    const openSuccessMessageModal = ({title, message}: MessageModalParams) => {
        openModal(generateUniqueString(), null, {
            dialogTitle: title,
            dialogMessage: message,
            showIcon: true,
            dialogType: DialogType.Success,
            dialogMaxWidthClass: "sm:max-w-xl sm:my-8 max-w-xs",
        });
    };

    return {
        openSuccessMessageModal
    };
}
