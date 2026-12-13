'use client'

import React from "react";

export default function Loader({fullScreenHeight = false, size = 50}: {fullScreenHeight?: boolean, size?: number}) {
    return (
        <div className={`text-center ${fullScreenHeight ? "h-screen" : "m-5"} flex justify-center items-center`}>
            <div className="relative z-10">
                <div className="flex shrink-0 items-center">
                    <div className="relative text-yellow-500 dark:text-amber-400"
                         style={{ width: `${size}px`, height: `${size}px` }}>
                        <svg
                            data-name="Layer 1"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="-35 -50 427.7 338.47"
                            className="w-full h-full"
                        >
                            <path
                                id="firstPartLogo"
                                fill="currentColor"
                                className="part"
                                d="m237.35,65.4c4.3-4.48,8.45-8.81,12.79-13.34H18.35c2.97-3.61,5.45-6.64,7.95-9.65C37.53,28.93,48.79,15.46,59.97,1.93c1.14-1.39,2.28-1.87,4.06-1.87C140.14 .1,216.25 .25,292.35 0c20.64-.07,35.81,16.7,35.34,36.14-.22,9.1-3.95,16.84-10.32,23.22-20.82,20.83-41.72,41.59-62.6,62.36-11.51,11.45-23.02,22.9-34.6,34.28-.83 .82-2.23,1.51-3.37,1.51-23.61.08-47.21.06-70.82.05-.36,0-.72-.05-1.92-.13,31.34-30.91,62.24-61.4,93.29-92.02Z"
                            />
                            <path
                                id="SecondPartLogo"
                                fill="currentColor"
                                className="part"
                                d="m305.13,191.55c-12.54,15.12-24.94,30.09-37.44,44.99-.82 .98-2.43,1.86-3.68,1.86-76.76 .08-153.53 .09-230.29 .04-13.34,0-25.92-8.61-30.82-21.21-5.28-13.57-3.51-26.18,6.59-37.01,2.51-2.69,6.23-4.24,8.86-6.85,29.7-29.42,59.31-58.94,88.89-88.48,1.71-1.71,3.39-2.52,5.9-2.51,20.77 .1,41.54 .03,62.32 .06,1.96,0,3.92 .3,6.42 .5-35.05,34.51-69.83,68.75-104.99,103.37h232.59c-1.69,2.04-2.96,3.57-4.34,5.26Z"
                            />
                        </svg>
                    </div>
                </div>
            </div>
        </div>
    );
}
