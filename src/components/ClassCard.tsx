/**
 * ClassCard.tsx
 *
 * Card component representing a single ML class.
 * Orchestrates camera recording, image upload, and thumbnail gallery via subcomponents.
 */
import { type ComponentProps, memo, useCallback, useMemo } from 'react';
import ImageGallery, { prepareImageGallery } from './ImageGallery';
import type { MLClass, MLImage } from '../types/ml';
import { type PendingTrainingDialog, prepareTrainingDialogs } from './DeferredTrainingDialogs';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import TrainingClassFrame, {
  ClassManagementActions,
  TrainingClassNameField,
  trainingClassLabel,
  trainingGalleryLabel,
} from './TrainingClassFrame';
import CameraPreview from './CameraPreview';
import type { CameraPreviewProps } from './CameraPreview';
import type { CaptureActions } from '../hooks/useClassCapture';
import type { Control } from 'react-hook-form';
import { FieldError } from './ui/field';
import { ML } from '../constants';
import type { TrainingClassNames } from '@/lib/training-class-names';
import { useClassCapture } from '../hooks/useClassCapture';
import { useIsPresent } from 'motion/react';
import { useTrainingClassName } from '../hooks/useClassManagement';

/**
 * Callback actions for the ClassCard component, grouped to reduce prop count.
 */
export interface ClassCardActions extends CaptureActions {
  /** Called to request removal of the entire class. */
  onRemove: (classId: string) => void;
  /** Called to clear all images from the class without removing it. */
  onClear: (classId: string) => void;
  /** Called to remove a specific subset of images by their IDs. */
  onRemoveImages: (classId: string, ids: string[]) => void;
  /** Called when a thumbnail image in the gallery is clicked. */
  onImageClick: (classId: string, img: MLImage) => void;
  /** Called when a file cannot be read or decoded as an image. */
  onError: (message: string) => void;
}

/**
 * Props for the ClassCard component.
 */
interface ClassCardProps extends Pick<CameraPreviewProps, 'camera'> {
  position: number;
  /** The ML class data to display and manage. */
  cls: MLClass;
  nameControl: Control<TrainingClassNames>;
  validateNames: () => void;
  /** Grouped callback actions for class management and user interactions. */
  actions: ClassCardActions;
  pendingDialog?: PendingTrainingDialog;
}

function EditableClassName({
  id,
  error,
  ...props
}: ComponentProps<typeof TrainingClassNameField> & { id: string; error?: string }) {
  const errorId = `${id}-error`;
  const tooltipTriggerRender = useMemo(() => <TrainingClassNameField {...props} />, [props]);
  return (
    <Tooltip triggerId={id} open={Boolean(error)} disabled={!error}>
      <TooltipTrigger
        closeOnClick={false}
        aria-describedby={error ? errorId : undefined}
        aria-errormessage={error ? errorId : undefined}
        aria-invalid={Boolean(error)}
        render={tooltipTriggerRender}
      />
      <TooltipContent collisionPadding={12} aria-hidden="true">
        {error}
      </TooltipContent>
      <FieldError id={errorId} role={undefined} aria-live="polite" className="sr-only">
        {error}
      </FieldError>
    </Tooltip>
  );
}

const ClassCard = memo(function ClassCard({
  cls,
  position,
  nameControl,
  validateNames,
  actions,
  pendingDialog,
  camera,
}: ClassCardProps) {
  const { onRemoveImages, onImageClick } = actions;
  const { field, error, edit } = useTrainingClassName(nameControl, position - 1, validateNames);
  const present = useIsPresent();
  const value = present ? field.value : cls.name;
  const nameError = present ? error : undefined;
  const { videoRef, isRecording, isUploading, startRecording, stopRecording, handleFileUpload } =
    useClassCapture(cls, actions);

  /** Forwards an image click to the parent with the current class ID. */
  const handleImageClick = useCallback(
    (img: MLImage) => {
      onImageClick(cls.id, img);
    },
    [onImageClick, cls.id],
  );

  /** Forwards a bulk image removal request to the parent with the current class ID. */
  const handleRemoveImages = useCallback(
    (ids: string[]) => {
      onRemoveImages(cls.id, ids);
    },
    [onRemoveImages, cls.id],
  );

  const classManagementActionsOnRemove = useCallback(
    () => actions.onRemove(cls.id),
    [actions, cls],
  );
  const classManagementActionsOnClear = useCallback(() => actions.onClear(cls.id), [actions, cls]);
  const editableClassNameOnChange = useCallback<
    NonNullable<React.ComponentProps<typeof EditableClassName>['onChange']>
  >((event) => edit(event.currentTarget.value), [edit]);
  const cameraPreviewFileActions = useMemo(
    () => (
      <ClassManagementActions
        cls={cls}
        position={position}
        onClear={classManagementActionsOnClear}
        onRemove={classManagementActionsOnRemove}
        onPrepare={prepareTrainingDialogs}
        pendingAction={pendingDialog?.type}
      />
    ),
    [cls, position, classManagementActionsOnClear, classManagementActionsOnRemove, pendingDialog],
  );
  const trainingClassFrameNameField = useMemo(
    () => (
      <EditableClassName
        {...field}
        id={`class-name-${cls.id}`}
        value={value}
        error={nameError}
        onChange={editableClassNameOnChange}
      />
    ),
    [field, cls, value, nameError, editableClassNameOnChange],
  );
  return (
    <TrainingClassFrame
      cls={cls}
      position={position}
      collectingImages={isRecording || isUploading}
      nameField={trainingClassFrameNameField}
    >
      <CameraPreview
        camera={camera}
        classLabel={trainingClassLabel(cls, position)}
        remainingCapacity={ML.MAX_IMAGES_PER_CLASS - cls.images.length}
        disabled={actions.captureDisabled || cls.images.length >= ML.MAX_IMAGES_PER_CLASS}
        isRecording={isRecording}
        onStartRecording={startRecording}
        onStopRecording={stopRecording}
        onFileUpload={handleFileUpload}
        videoRef={videoRef}
        onCaptureIntent={prepareImageGallery}
        fileActions={cameraPreviewFileActions}
      />
      <ImageGallery
        label={trainingGalleryLabel(cls, position)}
        images={cls.images}
        color={cls.color}
        onImageClick={handleImageClick}
        onRemoveImages={handleRemoveImages}
        pendingImageId={pendingDialog?.type === 'imagePreview' ? pendingDialog.image.id : undefined}
      />
    </TrainingClassFrame>
  );
});

export default ClassCard;
