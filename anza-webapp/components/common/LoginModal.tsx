import SignInPageContent from "@/components/auth/SignInPageContent";
import Modal from "./Modal";

interface Props {
  showLoginModal: boolean;
  setShowLoginModal: React.Dispatch<React.SetStateAction<boolean>>;
}

const LoginModal = ({ showLoginModal, setShowLoginModal }: Props) => {
  return (
    <Modal isOpen={showLoginModal} onClose={() => setShowLoginModal(false)}>
      <SignInPageContent onLoginSuccess={() => setShowLoginModal(false)} />
    </Modal>
  );
};

export default LoginModal;
