import {createModalHook} from "@/custom_hooks/formHooks/createModalHook";
import MarkdownImageForm from "@/custom_components/Form/MarkdownTextArea/MarkdownImageForm";
import {OpenMarkdownImageModel} from "@nextjs-shared/shared";
import {InsertMarkdownImageResult} from "@nextjs-shared/shared";

export const useMarkdownImageModal = createModalHook<
    OpenMarkdownImageModel,
    InsertMarkdownImageResult
>({
    allowed: "Users",
    modalId: "019c6c5b-be16-79e1-96bb-b8dbb99e123f",
    dialogTitleKey: "addImage",
    FormComponent: MarkdownImageForm,
});
