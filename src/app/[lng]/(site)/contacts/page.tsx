import type {JSX} from "react";
import ContactUsForm from "@/custom_components/website/contact/ContactUsForm";

export default async function Page(): Promise<JSX.Element> {
    return <ContactUsForm/>;
}
