type DOBProps = {
  day: string;
  month: string;
  year: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

export default function DateOfBirthInput({
  day,
  month,
  year,
  onChange,
}: DOBProps) {
  return (
    <div className="w-full mt-4">
      <div className="flex gap-4">
        {/* Month */}
        <input
          type="number"
          name="month"
          value={month}
          onChange={onChange}
          placeholder="Month"
          maxLength={2}
          className="w-1/3 border border-neutral-300 text-gray-800 rounded-[40px] px-4 py-3 text-sm"
        />
        {/* Day */}
        <input
          type="number"
          name="day"
          value={day}
          onChange={onChange}
          placeholder="Day"
          maxLength={2}
          className="w-1/3 border border-neutral-300 text-gray-800 rounded-[40px] px-4 py-3 text-sm"
        />

        {/* Year */}
        <input
          type="number"
          name="year"
          value={year}
          onChange={onChange}
          placeholder="Year"
          maxLength={4}
          className="w-1/3 border border-neutral-300 text-gray-800 rounded-[40px] px-4 py-3 text-sm"
        />
      </div>
    </div>
  );
}
