"use client";

import Button from "@/components/button";
import DateOfBirthInput from "@/components/common/DOP";
import Input from "@/components/common/input";
import { useRouter } from "next/navigation";
import { gql } from "@apollo/client";
import { useState } from "react";
import client from "@/lib/apollo-client";
import { useDispatch } from "react-redux";
import { setEmail, setUser } from "@/redux/store/slices/authSlices";

interface CreateAccountResponse {
  register: {
    user: {
      id: string;
      username: string;
    };
  };
}

interface CreateAccountVariables {
  input: {
    name: string;
    username: string;
    email: string;
    password: string;
  };
}

const CREATE_ACCOUNT = gql`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      user {
        id
        username
      }
    }
  }
`;

export default function CreateAccountPage() {
  const navigate = useRouter();

  // ✅ Manage form state
  const [formData, setFormData] = useState({
    name: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    day: "day",
    month: "month",
    year: "year",
  });
  const dispatch = useDispatch();

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    // const dob = `${formData.year}-${formData.month}-${formData.day}`;

    try {
      setLoading(true);
      setError(null);

      const { data } = await client.mutate<
        CreateAccountResponse,
        CreateAccountVariables
      >({
        mutation: CREATE_ACCOUNT,
        variables: {
          input: {
            name: formData.name,
            username: formData.username,
            email: formData.email,
            password: formData.password,
            // dob,  // Uncomment if required by API
          },
        },
      });
      dispatch(
        setUser({
          profile: {
            id: data?.register?.user?.id ?? "",
            username: data?.register.user.username,
          },
        })
      );
      dispatch(setEmail(formData.email));
      navigate.push("/verify-email");
    } catch (err) {
      console.error("GraphQL Error:", err);
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="text-3xl 2xl:text-4xl font-bold 2xl:pb-5 w-full text-left">
        Create an account
      </h1>
      <form onSubmit={handleSubmit}>
        <div className="w-full flex flex-col gap-4 2xl:gap-6 mb-3 2xl:mb-12">
          <Input
            type="text"
            name="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="Name"
            className="text-gray-800"
          />
          <Input
            type="text"
            name="username"
            value={formData.username}
            onChange={(e) =>
              setFormData({ ...formData, username: e.target.value })
            }
            placeholder="User Name"
            className="text-gray-800"
          />
          <Input
            type="email"
            name="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            placeholder="Email"
            className="text-gray-800"
          />
          <Input
            type="password"
            name="password"
            value={formData.password}
            onChange={(e) =>
              setFormData({ ...formData, password: e.target.value })
            }
            placeholder="Password"
            className="text-gray-800"
          />
          <Input
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={(e) =>
              setFormData({ ...formData, confirmPassword: e.target.value })
            }
            placeholder="Confirm Password"
            className="text-gray-800"
          />
        </div>
        <div className="hidden">
          <h2 className="text-[#717171] font-medium ">Date of birth</h2>
          <p className="text-[#8E8E8E] text-xs 2xl:text-sm">
            This will not be shown publicly. Confirm your own age, even if this
            account is for a business, a pet, or something else.
          </p>
          <div className="">
            <DateOfBirthInput
              day={formData.day}
              month={formData.month}
              year={formData.year}
              onChange={(e) => {
                const { name, value } = e.target;
                setFormData({ ...formData, [name]: value });
              }}
            />
          </div>
        </div>
        <div className="mt-6 flex items-center gap-4">
          <Button
            onClick={() => navigate.back()}
            type="button"
            className="w-full bg-white text-[#3F51B5] border border-[#3F51B5] rounded-[40px]"
          >
            Back
          </Button>
          <Button
            type="submit"
            className="w-full bg-[#3F51B5] text-white rounded-[40px]"
          >
            {loading ? "Creating..." : "Next"}
          </Button>
        </div>
        {error && <p className="text-red-500 mt-2">Error: {error}</p>}
        <div className="mt-4 text-center md:text-right">
          <p className="text-gray-600 text-sm">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => navigate.push("/login")}
              className="text-[#3F51B5] hover:underline font-medium cursor-pointer"
            >
              Sign in
            </button>
          </p>
        </div>
      </form>
    </>
  );
}
