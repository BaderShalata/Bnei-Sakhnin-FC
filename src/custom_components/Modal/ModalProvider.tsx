"use client";
import React, {JSX} from 'react';
import {ModalModel, useModalStore} from "@nextjs-shared/shared";
import ModalTemplate from "@/custom_components/Modal/ModalTemplate";

export default function ModalProvider(): JSX.Element {
    const modals: Record<string, ModalModel> = useModalStore((state) => state.modals);

    return (
        <>
            {Object.entries(modals).map(([id, modal]) => (
                modal.isOpen ?
                    <ModalTemplate key={id} id={id}>
                        {modal.content}
                    </ModalTemplate>
                    : null
            ))}
        </>
    );
}
