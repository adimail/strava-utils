import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";
import { MainLayout } from "@/components";
import { Button, Checkbox, Input, Textarea } from "@/components/ui";
import { createFileRoute } from "@tanstack/react-router";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "react-hot-toast";
import { z } from "zod";
import { FilePicker } from "@/modules/forms/components/FilePicker";
import { FormItem } from "@/modules/forms/components/FormItem";
import { useFileUpload } from "@/modules/forms/utils/hooks";
import { STEP_RESOLVERS } from "@/modules/forms/utils/schemas";
import type { MultiStepFormData } from "@/modules/forms/utils/types";

const TOTAL_STEPS = 3;

const searchSchema = z.object({
    step: z.number().int().min(1).max(TOTAL_STEPS).catch(1),
});

export const Route = createFileRoute("/_app/forms/")({
    validateSearch: searchSchema,
    component: MultiStepFormPage,
});

function MultiStepFormPage() {
    const { step } = Route.useSearch();
    const navigate = Route.useNavigate();
    const stepRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        gsap.fromTo(
            stepRef.current,
            { opacity: 0, y: 10 },
            { opacity: 1, y: 0, duration: 0.4 },
        );
    }, [step]);

    const setStep = (next: number) =>
        navigate({
            search: (prev) => ({
                ...prev,
                step: next,
            }),
        });

    const {
        upload: uploadProfile,
        isUploading: isUploadingProfile,
        progress: profileProgress,
        reset: resetProfileUpload,
    } = useFileUpload();

    const {
        upload: uploadDocs,
        isUploading: isUploadingDocs,
        progress: docsProgress,
        reset: resetDocsUpload,
    } = useFileUpload();

    const {
        register,
        handleSubmit,
        trigger,
        control,
        formState: { errors, isSubmitting },
    } = useForm<MultiStepFormData>({
        resolver: STEP_RESOLVERS[step - 1] as never,
        mode: "onChange",
        defaultValues: {
            services: [],
            userType: "individual",
            terms: false,
            consent: false,
        },
    });

    const userType = useWatch({ control, name: "userType" });
    const bioValue = useWatch({ control, name: "bio" }) ?? "";

    const nextStep = async () => {
        const valid = await trigger();
        if (valid && step < TOTAL_STEPS) {
            setStep(step + 1);
        }
    };

    const onSubmit = async (data: MultiStepFormData) => {
        try {
            toast.loading("Uploading files...", { id: "upload" });
            await uploadProfile(data.profilePhoto[0]);
            if (data.supportingDocs?.length) {
                await uploadDocs(Array.from(data.supportingDocs));
            }
            toast.success("Onboarding Complete!", { id: "upload" });
            navigate({ to: "/" });
        } catch {
            toast.error("Upload failed", { id: "upload" });
            resetProfileUpload();
            resetDocsUpload();
        }
    };

    const isGlobalLoading = isUploadingProfile || isUploadingDocs || isSubmitting;
    const progress = (step / TOTAL_STEPS) * 100;

    return (
        <MainLayout>
            <div className="max-w-4xl">
                <div className="mb-10">
                    <div className="flex justify-between items-end mb-4">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight text-text-primary">
                                Multistep Form
                            </h1>
                            <p className="text-text-secondary mt-2">
                                Upload your documents
                            </p>
                        </div>
                        <span className="text-xs font-mono text-brand tabular-nums">
                            STEP {step} OF {TOTAL_STEPS}
                        </span>
                    </div>

                    <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-brand transition-all duration-500 ease-out"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-8"
                    noValidate
                >
                    <div ref={stepRef}>
                        {step === 1 && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <FormItem
                                        label="Full Name"
                                        error={errors.fullName?.message}
                                        errorId="error-fullName"
                                    >
                                        <Input {...register("fullName")} />
                                    </FormItem>

                                    <FormItem
                                        label="Email Address"
                                        error={errors.email?.message}
                                        errorId="error-email"
                                    >
                                        <Input
                                            {...register("email")}
                                            type="email"
                                        />
                                    </FormItem>
                                </div>

                                <FormItem
                                    label="Phone Number"
                                    error={errors.phone?.message}
                                    errorId="error-phone"
                                >
                                    <Input {...register("phone")} />
                                </FormItem>

                                <div className="grid grid-cols-2 gap-4">
                                    <FormItem
                                        label="Age"
                                        error={errors.age?.message}
                                        errorId="error-age"
                                    >
                                        <Input
                                            {...register("age")}
                                            type="number"
                                        />
                                    </FormItem>

                                    <FormItem
                                        label="Monthly Income ($)"
                                        error={errors.income?.message}
                                        errorId="error-income"
                                    >
                                        <Input
                                            {...register("income")}
                                            type="number"
                                            step="0.01"
                                        />
                                    </FormItem>
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <FormItem
                                    label="Short Bio"
                                    error={errors.bio?.message}
                                    errorId="error-bio"
                                    hint={`${bioValue.length}/500`}
                                >
                                    <Textarea {...register("bio")} maxLength={500} />
                                </FormItem>

                                <FormItem
                                    label="User Type"
                                    error={errors.userType?.message}
                                    errorId="error-userType"
                                >
                                    <select
                                        {...register("userType")}
                                        className="w-full h-11 rounded-xl border border-white/10 bg-white/5 px-4 text-sm text-white outline-none focus:ring-2 focus:ring-brand/20"
                                    >
                                        <option value="individual">
                                            Individual
                                        </option>
                                        <option value="company">Company</option>
                                        <option value="freelancer">
                                            Freelancer
                                        </option>
                                    </select>
                                </FormItem>

                                {userType === "company" && (
                                    <FormItem
                                        label="Company Name"
                                        error={errors.companyName?.message}
                                        errorId="error-companyName"
                                    >
                                        <Input
                                            {...register("companyName")}
                                        />
                                    </FormItem>
                                )}

                                <FormItem
                                    label="Services Interested In"
                                    error={errors.services?.message}
                                    errorId="error-services"
                                >
                                    <div className="grid grid-cols-2 gap-3 p-4 border border-white/5 rounded-xl bg-white/5">
                                        {[
                                            "Design",
                                            "Development",
                                            "Marketing",
                                            "Consulting",
                                        ].map((s) => (
                                            <Checkbox
                                                key={s}
                                                label={s}
                                                value={s}
                                                {...register("services")}
                                            />
                                        ))}
                                    </div>
                                </FormItem>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-6">
                                <FormItem
                                    label="Profile Photo (JPG/PNG)"
                                    error={errors.profilePhoto?.message}
                                    errorId="error-profilePhoto"
                                >
                                    <FilePicker
                                        register={register("profilePhoto")}
                                        accept=".jpg,.png"
                                        loading={isUploadingProfile}
                                        progress={profileProgress}
                                    />
                                </FormItem>

                                <FormItem
                                    label="Supporting Documents"
                                    error={errors.supportingDocs?.message}
                                    errorId="error-supportingDocs"
                                >
                                    <FilePicker
                                        register={register("supportingDocs")}
                                        multiple
                                        accept=".pdf"
                                        loading={isUploadingDocs}
                                        progress={docsProgress}
                                    />
                                </FormItem>

                                <div className="space-y-3 pt-4 border-t border-white/5">
                                    <Checkbox
                                        {...register("terms")}
                                        label="I accept the Terms and Conditions"
                                        error={!!errors.terms}
                                        errorMessage={
                                            typeof errors.terms?.message ===
                                                "string"
                                                ? errors.terms.message
                                                : undefined
                                        }
                                    />

                                    <Checkbox
                                        {...register("consent")}
                                        label="I agree to the processing of my data"
                                        error={!!errors.consent}
                                        errorMessage={
                                            typeof errors.consent?.message ===
                                                "string"
                                                ? errors.consent.message
                                                : undefined
                                        }
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3 pt-6 border-t border-border">
                        {step > 1 && (
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setStep(step - 1)}
                                disabled={isGlobalLoading}
                            >
                                <ArrowLeftIcon /> Back
                            </Button>
                        )}

                        {step < TOTAL_STEPS ? (
                            <Button
                                type="button"
                                onClick={nextStep}
                                className="flex-1"
                            >
                                Continue <ArrowRightIcon />
                            </Button>
                        ) : (
                            <Button
                                type="submit"
                                state={
                                    isGlobalLoading ? "loading" : "default"
                                }
                                disabled={isGlobalLoading}
                                className="flex-1"
                            >
                                Complete Onboarding
                            </Button>
                        )}
                    </div>
                </form>
            </div>
        </MainLayout>
    );
}
