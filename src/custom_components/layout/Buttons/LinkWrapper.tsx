import Link from 'next/link';
import {ReactNode} from 'react';
import {pathBase} from "@/custom_utils/urlUtils";

type LinkWrapperProps = {
    iso3Locale: string;
    children: ReactNode;
    href?: string;
    disabled?: boolean;
    passHref?: boolean;
    className?: string;
    onClick?: () => void;
    [key: string]: unknown; // This allows other props to be passed down, but you can restrict this further if needed.
};

const LinkWrapper = ({iso3Locale, children, onClick, href, disabled, passHref, className, ...props}: LinkWrapperProps) => {
    const defaultClasses = "font-medium ps-2";
    const enabledClasses = "hover:underline text-gray-800 dark:text-yellow-300";
    const disabledClasses = "hover:no-underline text-gray-400";

    const baseClassName = `${defaultClasses} ${disabled ? disabledClasses : enabledClasses} ${className || ''}`.trim();


    if (disabled)
        return (
            <button disabled={true} className={baseClassName} {...props}>{children}</button>
        );

    return (
        <Link
            href={pathBase(href || '#', iso3Locale )}
            className={baseClassName}
            passHref={passHref}
            onClick={onClick}
        >{children}</Link>
    );
};

export default LinkWrapper;
