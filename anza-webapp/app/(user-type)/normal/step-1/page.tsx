export default function Step1() {
  return (
    <>
      <h1 className="text-4xl font-bold pb-6 text-left w-full">
        Step 1: Choose your account type
      </h1>
      <p className="text-[#3F51B5] font-medium mb-4">
        Select the type of account you want to create.
      </p>
      <form action="#">
        <div className="w-full flex flex-col gap-6 mb-6">
          {/* Add your input fields or options here */}
        </div>
        <button
          type="submit"
          className="w-full bg-[#3F51B5] hover:scale-105 text-white font-bold py-2 px-4 rounded"
        >
          Next
        </button>
      </form>
    </>
  );
}
